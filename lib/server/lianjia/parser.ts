import { load, type Cheerio, type CheerioAPI } from "cheerio";

import type {
  ParsedDetailResult,
  ParsedListPage,
  ParsedListingSummary
} from "@/lib/shared/types";

const LISTING_PATH_RE = /\/zufang\/([^/?#]+?)(?:\.html)?(?:[/?#]|$)/i;
const RENT_RE = /(\d[\d,]*)\s*元\/月/;
const AREA_RE = /([\d.]+)\s*㎡/;
const LAYOUT_RE = /\d+室\d+厅\d+卫|\d+室\d+厅|\d+房\d+厅|\d+居室?/;

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function compactText(value: string | undefined | null): string {
  return normalizeWhitespace((value ?? "").replace(/\u00a0/g, " "));
}

function firstNonEmpty(...values: Array<string | undefined | null>): string | null {
  for (const value of values) {
    const text = compactText(value);
    if (text) {
      return text;
    }
  }
  return null;
}

function absoluteUrl(href: string, pageUrl?: string | null): string {
  try {
    return new URL(href, pageUrl ?? "https://bj.lianjia.com").toString();
  } catch {
    return href;
  }
}

export function detectLianjiaCaptcha(html: string): boolean {
  const $ = load(html);
  const text = compactText($.text()).toLowerCase();
  if (
    text.includes("人机验证") ||
    text.includes("安全验证") ||
    text.includes("captcha") ||
    text.includes("验证通过后继续访问") ||
    text.includes("点击按钮开始验证")
  ) {
    return true;
  }

  return Boolean(
    $('[class*="captcha"], [id*="captcha"], iframe[src*="captcha"], script[src*="captcha"]').length
  );
}

export function shouldAbortLianjiaCrawl(html: string): { abort: boolean; reason: string | null } {
  if (detectLianjiaCaptcha(html)) {
    return { abort: true, reason: "CAPTCHA detected" };
  }

  return { abort: false, reason: null };
}

export function extractLianjiaListingId(href: string): string | null {
  const match = href.match(LISTING_PATH_RE);
  if (!match) {
    return null;
  }

  return match[1].replace(/\.html$/i, "");
}

function guessCommunityName(title: string, description: string | null): string {
  const normalizedTitle = compactText(title);
  const titleSegment = normalizedTitle.replace(/^(整租|合租|房源|出租)[·•\-\s]*/u, "");
  const fromTitle = titleSegment.match(/^([^|｜\-·，,()\s]+(?:[^|｜\-·，,()\s]*[\u4e00-\u9fff])?)/u)?.[1];
  if (fromTitle) {
    return fromTitle;
  }

  const descriptionText = compactText(description);
  const descriptionMatch = descriptionText.match(/([^\s|｜\-·，,()]+小区|[^\s|｜\-·，,()]+苑|[^\s|｜\-·，,()]+家园|[^\s|｜\-·，,()]+公寓)/u);
  if (descriptionMatch) {
    return descriptionMatch[1];
  }

  return normalizedTitle || descriptionText;
}

function guessDistrictText(description: string | null, breadcrumb: string | null): string | null {
  const candidates = [description, breadcrumb];
  for (const candidate of candidates) {
    const text = compactText(candidate);
    if (!text) {
      continue;
    }

    const districtMatch = text.match(/([^\s|｜\-·，,()]+区|[^\s|｜\-·，,()]+县|[^\s|｜\-·，,()]+市)/u);
    if (districtMatch) {
      return districtMatch[1];
    }
  }

  return null;
}

function guessLayout(text: string | null): string | null {
  if (!text) {
    return null;
  }

  const match = text.match(LAYOUT_RE);
  return match ? match[0] : null;
}

function guessArea(text: string | null): number | null {
  if (!text) {
    return null;
  }

  const match = text.match(AREA_RE);
  return match ? Number(match[1]) : null;
}

function guessRent(text: string | null): number | null {
  if (!text) {
    return null;
  }

  const match = text.match(RENT_RE);
  if (!match) {
    return null;
  }

  const rent = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(rent) ? rent : null;
}

function selectPageLinks($: CheerioAPI): string[] {
  const links = new Set<string>();
  $("a[href]").each((_, element) => {
    const href = compactText($(element).attr("href"));
    const text = compactText($(element).text());
    if (!href || !/下一页|下页|next|›|»|>/.test(text.toLowerCase())) {
      return;
    }
    links.add(href);
  });
  return [...links];
}

function collectCandidateBlocks($: CheerioAPI): Cheerio<any>[] {
  const selectors = [
    ".content__list--item",
    "li[class*='item']",
    "article",
    "section",
    "[data-houseid]",
    "[data-el='listing']"
  ];

  const blocks: Cheerio<any>[] = [];
  const seen = new Set<string>();

  for (const selector of selectors) {
    $(selector).each((_, element) => {
      const block = $(element);
      const anchor = block.find("a[href*='/zufang/']").first();
      const href = compactText(anchor.attr("href"));
      if (!href) {
        return;
      }

      if (seen.has(href)) {
        return;
      }
      seen.add(href);
      blocks.push(block);
    });
  }

  return blocks;
}

function parseListingBlock(block: Cheerio<any>, pageUrl?: string | null): ParsedListingSummary | null {
  const anchor = block.find("a[href*='/zufang/']").first();
  const href = compactText(anchor.attr("href"));
  if (!href) {
    return null;
  }

  const listingId = extractLianjiaListingId(href);
  if (!listingId) {
    return null;
  }

  const title =
    firstNonEmpty(
      block.find("[class*='title']").first().text(),
      anchor.text(),
      block.find("h1, h2, h3").first().text()
    ) ?? listingId;
  const description = firstNonEmpty(
    block.find("[class*='des']").first().text(),
    block.find("[class*='desc']").first().text(),
    block.find("p").eq(1).text(),
    block.text()
  );
  const descriptionText = compactText(description);
  const breadcrumb = firstNonEmpty(block.find("[class*='breadcrumb']").first().text(), block.find("nav").text());
  const combinedText = compactText(`${title} ${descriptionText}`);

  const totalRentCny = guessRent(
    firstNonEmpty(
      block.find("[class*='price']").first().text(),
      block.find("[class*='bottom']").first().text(),
      block.find("[class*='priceInfo']").first().text(),
      combinedText
    )
  );
  const areaM2 = guessArea(
    firstNonEmpty(
      block.find("[class*='area']").first().text(),
      block.find("[class*='des']").first().text(),
      combinedText
    )
  );
  const layout = guessLayout(
    firstNonEmpty(
      block.find("[class*='room']").first().text(),
      block.find("[class*='layout']").first().text(),
      combinedText
    )
  );

  const communityName = guessCommunityName(title, descriptionText);
  const districtText = guessDistrictText(descriptionText, breadcrumb);

  return {
    listingId,
    title: compactText(title),
    communityName: compactText(communityName),
    districtText,
    totalRentCny,
    layout,
    areaM2,
    listingUrl: absoluteUrl(href, pageUrl)
  };
}

export function parseLianjiaListPage(html: string, pageUrl?: string | null): ParsedListPage {
  const $ = load(html);
  const blocks = collectCandidateBlocks($);
  const listings: ParsedListingSummary[] = [];
  const seenIds = new Set<string>();

  for (const block of blocks) {
    const parsed = parseListingBlock(block, pageUrl);
    if (!parsed || seenIds.has(parsed.listingId)) {
      continue;
    }
    seenIds.add(parsed.listingId);
    listings.push(parsed);
  }

  const nextPageHref = selectPageLinks($)[0] ?? null;
  return {
    listings,
    nextPageUrl: nextPageHref ? absoluteUrl(nextPageHref, pageUrl) : null
  };
}

function parseFromLabels($: CheerioAPI, labels: RegExp[]): string | null {
  const candidates: string[] = [];
  $("[class], [id], p, li, span, div").each((_, element) => {
    const text = compactText($(element).text());
    if (!text) {
      return;
    }
    candidates.push(text);
  });

  for (const candidate of candidates) {
    for (const label of labels) {
      const match = candidate.match(label);
      if (match) {
        return match[1];
      }
    }
  }

  return null;
}

export function parseLianjiaDetailPage(html: string, pageUrl?: string | null): ParsedDetailResult {
  const $ = load(html);
  const title = firstNonEmpty($("h1").first().text(), $("[class*='title']").first().text(), $("title").text());
  const bodyText = compactText($.text());
  const descriptionText = parseFromLabels($, [/(?:位置|地址|小区位置|所在区域|位置).*?([^\n|｜]{2,40}?)(?:\s{2,}|$)/u]) ?? bodyText;

  const communityName = firstNonEmpty(
    guessCommunityName(title ?? "", descriptionText),
    descriptionText.match(/([^\s|｜\-·，,()]+小区|[^\s|｜\-·，,()]+苑|[^\s|｜\-·，,()]+家园|[^\s|｜\-·，,()]+公寓)/u)?.[1]
  );

  const totalRentCny = guessRent(
    firstNonEmpty(
      $("[class*='price']").first().text(),
      $("[class*='rent']").first().text(),
      bodyText
    )
  );
  const layout = guessLayout(
    firstNonEmpty(
      $("[class*='room']").first().text(),
      $("[class*='layout']").first().text(),
      bodyText
    )
  );
  const areaM2 = guessArea(firstNonEmpty($("[class*='area']").first().text(), bodyText));
  const districtText = guessDistrictText(
    firstNonEmpty(
      $("[class*='region']").first().text(),
      $("[class*='position']").first().text(),
      $("[class*='crumb']").first().text(),
      bodyText
    ),
    firstNonEmpty($("nav").text(), $("title").text())
  );

  const parsed: ParsedDetailResult = {};
  if (title) {
    parsed.title = compactText(title);
  }
  if (communityName) {
    parsed.communityName = compactText(communityName);
  }
  if (districtText) {
    parsed.districtText = districtText;
  }
  if (typeof totalRentCny === "number") {
    parsed.totalRentCny = totalRentCny;
  }
  if (layout) {
    parsed.layout = layout;
  }
  if (typeof areaM2 === "number") {
    parsed.areaM2 = areaM2;
  }

  return parsed;
}
