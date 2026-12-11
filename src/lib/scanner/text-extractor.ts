import type { Page } from "playwright";
import { viewportSize } from "@/lib/constants";
import type { ExtractedPage, ViewportName } from "@/lib/domain";
import { primaryLanguage } from "@/lib/languages";

export async function extractPage(
  page: Page,
  input: { url: string; language: string; viewport: ViewportName; fluidWidth?: number },
): Promise<ExtractedPage> {
  const size = viewportSize(input.viewport, input.fluidWidth);
  const payload = await page.evaluate(() => {
    function hidden(element: Element) {
      const style = window.getComputedStyle(element);
      if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return true;
      if (element.getAttribute("aria-hidden") === "true") return true;
      const rect = element.getBoundingClientRect();
      return rect.width === 0 && rect.height === 0;
    }

    function selectorFor(element: Element) {
      if (element.id && /^[A-Za-z][\w:-]*$/.test(element.id)) return `#${CSS.escape(element.id)}`;
      const parts: string[] = [];
      let current: Element | null = element;
      while (current && current.tagName.toLowerCase() !== "html") {
        const parent: Element | null = current.parentElement;
        if (!parent) break;
        const tag = current.tagName.toLowerCase();
        const siblings = [...parent.children].filter((child) => child.tagName === current?.tagName);
        parts.unshift(`${tag}:nth-of-type(${siblings.indexOf(current) + 1})`);
        if (current.id && /^[A-Za-z][\w:-]*$/.test(current.id)) {
          parts[0] = `#${CSS.escape(current.id)}`;
          break;
        }
        current = parent;
        if (parts.length > 5) break;
      }
      return parts.join(" > ");
    }

    function scrollable(element: Element, style: CSSStyleDeclaration) {
      const marker = `${element.id} ${element.className}`;
      if (/carousel|slider|swiper|marquee|scroll-area/i.test(marker)) return true;
      const tag = element.tagName.toLowerCase();
      if (tag === "html" || tag === "body" || tag === "main") return true;
      const overflows = ["auto", "scroll"].includes(style.overflowX) || ["auto", "scroll"].includes(style.overflowY);
      return overflows && (element.clientHeight > 180 || element.clientWidth > 280);
    }

    const interactive = new Set(["a", "button", "label", "h1", "h2", "h3", "h4", "h5", "h6"]);
    const nodes = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6,p,button,a,label,li,td,th,figcaption,summary,img,input,textarea,span")];
    const skip = new Set<Element>();
    const elements: Array<Record<string, unknown>> = [];

    for (const node of nodes) {
      if (skip.has(node) || hidden(node)) continue;
      const tag = node.tagName.toLowerCase();
      if (tag === "input" && ["hidden", "password", "checkbox", "radio", "submit"].includes((node as HTMLInputElement).type)) continue;
      if (interactive.has(tag)) node.querySelectorAll("*").forEach((child) => skip.add(child));
      const style = window.getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      const text = (node.textContent ?? "").replace(/\s+/g, " ").trim();
      const alt = node.getAttribute("alt") ?? "";
      const placeholder = node.getAttribute("placeholder") ?? "";
      if (!text && !alt && !placeholder) {
        if (tag !== "button" && tag !== "a") continue;
      }
      if (tag === "span" && text.length > 80) continue;
      elements.push({
        selector: selectorFor(node),
        tag,
        text: text.slice(0, 500),
        alt: alt.slice(0, 300),
        placeholder: placeholder.slice(0, 300),
        href: node instanceof HTMLAnchorElement ? node.href : null,
        role: node.getAttribute("role") ?? "",
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        overflow: {
          scrollWidth: node.scrollWidth,
          clientWidth: node.clientWidth,
          scrollHeight: node.scrollHeight,
          clientHeight: node.clientHeight,
          overflowX: style.overflowX,
          overflowY: style.overflowY,
          intentionallyScrollable: scrollable(node, style),
        },
      });
      if (elements.length >= 120) break;
    }

    const links = [...document.querySelectorAll("a")].slice(0, 80).map((anchor) => ({
      href: anchor.getAttribute("href") ?? "",
      text: (anchor.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 200),
      selector: selectorFor(anchor),
    }));

    const buttons = [...document.querySelectorAll("button")].slice(0, 40).map((button) => ({
      selector: selectorFor(button),
      text: (button.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 200),
      type: button.getAttribute("type") || "submit",
      associatedWithForm: Boolean(button.closest("form") || button.getAttribute("form")),
    }));

    return {
      finalUrl: location.href,
      metadata: {
        title: document.title ?? "",
        description: document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "",
        htmlLang: document.documentElement.lang ?? "",
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? "",
        hreflangs: [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((link) => ({
          lang: link.getAttribute("hreflang") ?? "",
          href: link.getAttribute("href") ?? "",
        })),
      },
      elements,
      links,
      buttons,
    };
  });

  return {
    url: input.url,
    finalUrl: payload.finalUrl,
    language: primaryLanguage(input.language),
    viewport: input.viewport,
    viewportSize: { width: size.width, height: size.height },
    metadata: payload.metadata,
    elements: payload.elements as unknown as ExtractedPage["elements"],
    links: payload.links,
    buttons: payload.buttons,
    screenshotKey: null,
    error: null,
  };
}
