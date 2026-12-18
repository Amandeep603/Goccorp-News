export interface WritingMetrics {
  wordCount: number;
  readingTimeMinutes: number;
  titleCharCount: number;
  summaryCharCount: number;
  headingCount: number;
  paragraphCount: number;
}

export function stripHtmlToPlainText(html: string): string {
  if (!html) return "";
  return html
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|tr|blockquote)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Counts words across English, numbers, and Devanagari/Unicode scripts accurately.
 */
export function computeWritingMetrics(input: {
  title: string;
  summary: string;
  content: string;
}): WritingMetrics {
  const plainBody = stripHtmlToPlainText(input.content || "");
  const wordCount = plainBody ? plainBody.split(/\s+/).filter(Boolean).length : 0;
  const readingTimeMinutes = wordCount > 0 ? Math.max(1, Math.ceil(wordCount / 200)) : 0;

  const headingMatches = (input.content || "").match(/<h[2-4][^>]*>/gi);
  const paragraphMatches = (input.content || "").match(/<p[^>]*>/gi);

  return {
    wordCount,
    readingTimeMinutes,
    titleCharCount: (input.title || "").length,
    summaryCharCount: (input.summary || "").length,
    headingCount: headingMatches ? headingMatches.length : 0,
    paragraphCount: paragraphMatches ? paragraphMatches.length : 0,
  };
}

export const KEY_HIGHLIGHTS_SNIPPET = `
<div data-editorial-block="key-highlights" class="govcorp-key-highlights">
  <h3>Key Highlights</h3>
  <ul>
    <li>[Key takeaway 1: policy, milestone, or financial figure]</li>
    <li>[Key takeaway 2: timeline, allocation, or stakeholder impact]</li>
    <li>[Key takeaway 3: regulatory or market significance]</li>
  </ul>
</div>
<p></p>
`.trim();

export const SOURCES_BLOCK_SNIPPET = `
<div data-editorial-block="sources" class="govcorp-sources">
  <h3>Sources &amp; Official References</h3>
  <ul>
    <li>[Official Press Release / Exchange Filing / Ministry Notification]</li>
    <li>[Document Title or Reference URL]</li>
  </ul>
</div>
<p></p>
`.trim();

export interface ArticleTemplate {
  id: string;
  label: string;
  categoryHint: string;
  description: string;
  suggestedSummary: string;
  html: string;
}

export const EDITORIAL_TEMPLATES: ArticleTemplate[] = [
  {
    id: "psu-news",
    label: "PSU News",
    categoryHint: "PSUs / CPSEs",
    description: "Structured report for Maharatna, Navratna, and Miniratna PSU developments.",
    suggestedSummary:
      "[Name of PSU] announced [key development/project], involving [investment/capacity/scope] across [region/sector].",
    html: `
<p><strong>NEW DELHI:</strong> [Opening lead paragraph summarizing what the public sector undertaking announced, verified date, and primary significance.]</p>
<div data-editorial-block="key-highlights" class="govcorp-key-highlights">
  <h3>Key Highlights</h3>
  <ul>
    <li>[PSU Name &amp; Ministry Oversight]</li>
    <li>[Approved Outlay / Project Capacity / Timeline]</li>
    <li>[Expected Operational or Strategic Impact]</li>
  </ul>
</div>
<h2>Project Scope and Operational Details</h2>
<p>[Describe approved plans, board decisions, MoUs, or tender milestones based on official statements or filings.]</p>
<h2>Strategic and Sectoral Impact</h2>
<p>[Explain relevance to India's public sector roadmap, energy/infrastructure capacity, or supply chain goals.]</p>
<div data-editorial-block="sources" class="govcorp-sources">
  <h3>Sources &amp; Official References</h3>
  <ul>
    <li>[Press Release / PIB Notification / BSE-NSE Filing Reference]</li>
  </ul>
</div>
    `.trim(),
  },
  {
    id: "appointments",
    label: "Appointments",
    categoryHint: "Leadership & Governance",
    description: "Executive, CMD, Board-level, and regulatory appointment brief.",
    suggestedSummary:
      "[Competent Authority / ACC / Board] has approved the appointment of [Name] as [Designation] at [Organisation].",
    html: `
<p><strong>NEW DELHI:</strong> [Appointment lead specifying appointee name, new role, organisation, approving body, and effective tenure or date.]</p>
<h2>Appointment Order Details</h2>
<table>
  <tbody>
    <tr><th>Detail</th><th>Information</th></tr>
    <tr><td>Appointee Name</td><td>[Full Name]</td></tr>
    <tr><td>Designation</td><td>[Position / Role]</td></tr>
    <tr><td>Organisation</td><td>[PSU / Ministry / Corporation]</td></tr>
    <tr><td>Approving Authority</td><td>[ACC / PESB / Board]</td></tr>
    <tr><td>Effective Date / Tenure</td><td>[Date / Tenure]</td></tr>
  </tbody>
</table>
<h2>Professional Background</h2>
<p>[Summarize verified prior roles, academic qualifications, and domain experience from official bio or notification.]</p>
<div data-editorial-block="sources" class="govcorp-sources">
  <h3>Sources &amp; Official References</h3>
  <ul>
    <li>[DoPT / PESB / Stock Exchange Intimation Reference]</li>
  </ul>
</div>
    `.trim(),
  },
  {
    id: "quarterly-results",
    label: "Quarterly Results",
    categoryHint: "Finance & Markets",
    description: "Q1/Q2/Q3/Q4 corporate and PSU financial performance template with metrics table.",
    suggestedSummary:
      "[Company Name] reported its [Quarter FY] financial results, posting revenue of [Amount] and net profit of [Amount].",
    html: `
<p>[Lead paragraph reporting revenue from operations, net profit (PAT), EBITDA, and YoY/QoQ movement for the reported quarter.]</p>
<h2>Financial Performance Snapshot</h2>
<table>
  <tbody>
    <tr><th>Metric</th><th>[Current Quarter]</th><th>[Year-Ago Quarter]</th><th>YoY Change</th></tr>
    <tr><td>Revenue from Operations</td><td>[Amount]</td><td>[Amount]</td><td>[%]</td></tr>
    <tr><td>EBITDA</td><td>[Amount]</td><td>[Amount]</td><td>[%]</td></tr>
    <tr><td>Net Profit (PAT)</td><td>[Amount]</td><td>[Amount]</td><td>[%]</td></tr>
    <tr><td>Operating Margin</td><td>[%]</td><td>[%]</td><td>[bps]</td></tr>
  </tbody>
</table>
<h2>Segment Performance and Order Book</h2>
<p>[Highlight key business segments, production/dispatch volumes, capital expenditure, or dividend announcements.]</p>
<h2>Management Commentary &amp; Outlook</h2>
<p>[Include verified executive quotes or guidance from official investor presentation or earnings release.]</p>
<div data-editorial-block="sources" class="govcorp-sources">
  <h3>Sources &amp; Official References</h3>
  <ul>
    <li>[BSE / NSE Regulation 33 Filing / Investor Presentation]</li>
  </ul>
</div>
    `.trim(),
  },
  {
    id: "company-announcements",
    label: "Company Announcements",
    categoryHint: "Corporate Sector",
    description: "Contract wins, MoUs, joint ventures, capex approvals, and exchange disclosures.",
    suggestedSummary:
      "[Company Name] disclosed [announcement type] valued at [Amount/Scale] with [Counterparty/Authority].",
    html: `
<p>[Opening summary stating the exact regulatory disclosure under SEBI LODR / official corporate press release.]</p>
<div data-editorial-block="key-highlights" class="govcorp-key-highlights">
  <h3>Key Highlights</h3>
  <ul>
    <li>[Announcement Type: Order Win / Joint Venture / Capex / Commissioning]</li>
    <li>[Financial Value or Capacity Addition]</li>
    <li>[Execution Timeline / Counterparty]</li>
  </ul>
</div>
<h2>Disclosure Details</h2>
<p>[Present material terms, execution milestones, and regulatory approvals cited in the announcement.]</p>
<div data-editorial-block="sources" class="govcorp-sources">
  <h3>Sources &amp; Official References</h3>
  <ul>
    <li>[Corporate Filing / Press Release]</li>
  </ul>
</div>
    `.trim(),
  },
  {
    id: "government-policy",
    label: "Government Policy",
    categoryHint: "Government & Policy",
    description: "Cabinet approvals, ministry guidelines, budget allocations, and regulatory frameworks.",
    suggestedSummary:
      "[Ministry / Cabinet] unveiled [policy/scheme name] aimed at [objective], with provisions covering [beneficiaries/sectors].",
    html: `
<p><strong>NEW DELHI:</strong> [Lead paragraph summarizing the policy notification, approving body, and effective implementation scope.]</p>
<h2>Core Policy Provisions</h2>
<ul>
  <li>[Eligibility / Scope]</li>
  <li>[Budgetary Outlay or Incentive Structure]</li>
  <li>[Compliance Timeline or Implementation Agency]</li>
</ul>
<h2>Implementation Framework</h2>
<p>[Detail ministerial oversight, state/PSU coordination, and transition milestones.]</p>
<h2>Industry and Public Sector Implications</h2>
<p>[Outline expected effects on target industries, public infrastructure, and compliance obligations.]</p>
<div data-editorial-block="sources" class="govcorp-sources">
  <h3>Sources &amp; Official References</h3>
  <ul>
    <li>[Gazette Notification / PIB Release / Ministry Circular]</li>
  </ul>
</div>
    `.trim(),
  },
  {
    id: "interviews",
    label: "Interviews",
    categoryHint: "Executive Q&A",
    description: "Structured Q&A format for leadership interviews with verified attribution.",
    suggestedSummary:
      "In an exclusive conversation with GovCorp News, [Name, Designation at Organisation] discusses [key themes].",
    html: `
<p>[Short introductory context introducing the interviewee, role, organisation, and timing/venue of the interview.]</p>
<div data-editorial-block="key-highlights" class="govcorp-key-highlights">
  <h3>Interview Highlights</h3>
  <ul>
    <li>[Core strategic theme 1]</li>
    <li>[Capital expenditure or expansion outlook]</li>
    <li>[Policy or sector viewpoint]</li>
  </ul>
</div>
<h3>Q: [First question to the interviewee?]</h3>
<p><strong>[Interviewee Last Name]:</strong> [Exact quoted or approved edited response.]</p>
<h3>Q: [Second question covering projects, financials, or policy?]</h3>
<p><strong>[Interviewee Last Name]:</strong> [Exact quoted or approved edited response.]</p>
<h3>Q: [Third question on outlook for FY ahead?]</h3>
<p><strong>[Interviewee Last Name]:</strong> [Exact quoted or approved edited response.]</p>
    `.trim(),
  },
];

export const ALSO_READ_LABEL_OPTIONS = [
  { value: "ALSO READ", label: "Also Read" },
  { value: "READ MORE", label: "Read More" },
  { value: "RELATED NEWS", label: "Related News" },
] as const;

export type AlsoReadLabel = (typeof ALSO_READ_LABEL_OPTIONS)[number]["value"];

export function normalizeAlsoReadLabel(raw: string | null | undefined): AlsoReadLabel {
  const upper = (raw || "").trim().toUpperCase();
  if (upper === "READ MORE") return "READ MORE";
  if (upper === "RELATED NEWS") return "RELATED NEWS";
  return "ALSO READ";
}

const ALLOWED_PASTE_ALIGN = /^(left|center|right|justify)$/i;

/**
 * Sanitizes and normalizes pasted rich HTML (including Microsoft Word and Google Docs)
 * so useful semantic formatting is kept while scripts, Word XML, and font/size noise are stripped.
 */
export function cleanPastedEditorialHtml(rawHtml: string): string {
  if (!rawHtml) return "";

  let html = rawHtml
    // Strip Word conditional comments & HTML comments
    .replace(/<!--[\s\S]*?-->/g, "")
    // Strip XML processing instructions & Word XML blocks
    .replace(/<\?xml[\s\S]*?\?>/gi, "")
    .replace(/<xml\b[^>]*>[\s\S]*?<\/xml>/gi, "")
    .replace(/<\/?(?:o|w|m|v):[a-z0-9_-]+[^>]*>/gi, "")
    // Strip scripts, styles, meta, link tags
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(?:meta|link)\b[^>]*>/gi, "")
    // Strip inline event handlers and unsafe URI schemes
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(
      /\s(href|src)\s*=\s*(?:"\s*(?:javascript|vbscript|data:text\/html)[^"]*"|'\s*(?:javascript|vbscript|data:text\/html)[^']*')/gi,
      ""
    );

  // Unwrap Google Docs wrapper `<b style="font-weight:normal">` -> `<span ...>`
  html = html.replace(
    /<b\b([^>]*font-weight\s*:\s*(?:normal|400)[^>]*)>([\s\S]*?)<\/b>/gi,
    "<span$1>$2</span>"
  );

  // Convert legacy `<font color="...">` to `<span style="color: ...">`
  html = html.replace(
    /<font\b([^>]*)color\s*=\s*["']([^"']+)["']([^>]*)>/gi,
    (_m, before, color, after) => {
      const cleanColor = color.trim();
      return /^(?:#[0-9a-f]{3,6}|rgb\([\d,\s]+\))$/i.test(cleanColor)
        ? `<span style="color: ${cleanColor}"${before}${after}>`
        : `<span${before}${after}>`;
    }
  ).replace(/<\/font>/gi, "</span>");

  // Remove Mso* CSS classes
  html = html.replace(/\sclass\s*=\s*(?:"([^"]*)"|'([^']*)')/gi, (_m, dq, sq) => {
    const raw = (dq ?? sq ?? "").trim();
    const kept = raw
      .split(/\s+/)
      .filter((cls: string) => cls && !/^Mso/i.test(cls) && !/^Apple-/i.test(cls));
    return kept.length > 0 ? ` class="${kept.join(" ")}"` : "";
  });

  // Filter inline style declarations: remove Word/Docs font-family, font-size, mso-*, etc.
  html = html.replace(/\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi, (_m, dq, sq) => {
    const rawStyle = dq ?? sq ?? "";
    const keptDecls: string[] = [];

    for (const decl of rawStyle.split(";")) {
      const colonIdx = decl.indexOf(":");
      if (colonIdx === -1) continue;
      const prop = decl.slice(0, colonIdx).trim().toLowerCase();
      const val = decl.slice(colonIdx + 1).trim();
      if (!prop || !val || prop.startsWith("mso-")) continue;

      if (prop === "text-align" && ALLOWED_PASTE_ALIGN.test(val)) {
        keptDecls.push(`text-align: ${val.toLowerCase()}`);
      } else if (prop === "font-weight") {
        if (/^(bold|[6-9]00)$/i.test(val)) keptDecls.push("font-weight: bold");
      } else if (prop === "font-style" && /^italic$/i.test(val)) {
        keptDecls.push("font-style: italic");
      } else if (prop === "text-decoration" || prop === "text-decoration-line") {
        if (/underline/i.test(val)) keptDecls.push("text-decoration: underline");
        else if (/line-through/i.test(val)) keptDecls.push("text-decoration: line-through");
      } else if (prop === "vertical-align" && /^(super|sub)$/i.test(val)) {
        keptDecls.push(`vertical-align: ${val.toLowerCase()}`);
      } else if (prop === "color") {
        const lower = val.toLowerCase();
        if (
          lower !== "black" &&
          lower !== "#000" &&
          lower !== "#000000" &&
          lower !== "rgb(0, 0, 0)" &&
          lower !== "windowtext" &&
          /^(?:#(?:[0-9a-f]{3}|[0-9a-f]{6})|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/i.test(
            val
          )
        ) {
          keptDecls.push(`color: ${val}`);
        }
      } else if (prop === "background-color" || prop === "background") {
        const lower = val.toLowerCase();
        if (
          lower !== "transparent" &&
          lower !== "white" &&
          lower !== "#fff" &&
          lower !== "#ffffff" &&
          lower !== "rgb(255, 255, 255)" &&
          /^(?:#(?:[0-9a-f]{3}|[0-9a-f]{6})|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/i.test(
            val
          )
        ) {
          keptDecls.push(`background-color: ${val}`);
        }
      } else if (prop === "margin-left" || prop === "padding-left") {
        const m = val.match(/^(\d+(?:\.\d+)?)(px|pt|rem|em)$/i);
        if (m) {
          const num = Number(m[1]);
          const unit = m[2].toLowerCase();
          const px = unit === "pt" ? Math.round(num * 1.333) : unit === "px" ? num : num * 16;
          if (px >= 12) {
            keptDecls.push(`margin-left: ${Math.min(160, Math.round(px))}px`);
          }
        }
      }
    }

    return keptDecls.length > 0 ? ` style="${keptDecls.join("; ")}"` : "";
  });

  return html;
}
