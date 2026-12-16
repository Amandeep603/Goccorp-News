async function testSeo() {
  const routes = [
    { name: "Homepage", url: "http://127.0.0.1:3000/" },
    { name: "Article Page", url: "http://127.0.0.1:3000/article/puneet-kansalias-to-take-over-as-aai-chairman" },
    { name: "Category Page", url: "http://127.0.0.1:3000/sectors" },
    { name: "Subcategory Page", url: "http://127.0.0.1:3000/sectors/aviation" },
    { name: "Hindi News Page", url: "http://127.0.0.1:3000/hindi-news" },
    { name: "Top Stories Page", url: "http://127.0.0.1:3000/top-stories" },
  ];

  for (const r of routes) {
    console.log(`\n================== ${r.name.toUpperCase()} (${r.url}) ==================`);
    const res = await fetch(r.url);
    if (!res.ok) {
      console.error(`HTTP error: ${res.status}`);
      continue;
    }
    const html = await res.text();

    const titleMatch = html.match(/<title>([^<]*)<\/title>/i);
    console.log("TITLE:", titleMatch ? titleMatch[1] : "NONE");

    const descMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i);
    console.log("META DESCRIPTION:", descMatch ? descMatch[1].slice(0, 80) + "..." : "NONE");

    const canonicalMatch = html.match(/<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']*)["']/i);
    console.log("CANONICAL:", canonicalMatch ? canonicalMatch[1] : "NONE");

    const ogTitleMatch = html.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']*)["']/i);
    console.log("OG:TITLE:", ogTitleMatch ? ogTitleMatch[1] : "NONE");

    const ogTypeMatch = html.match(/<meta[^>]*property=["']og:type["'][^>]*content=["']([^"']*)["']/i);
    console.log("OG:TYPE:", ogTypeMatch ? ogTypeMatch[1] : "NONE");

    const ogImageMatch = html.match(/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']*)["']/i);
    console.log("OG:IMAGE:", ogImageMatch ? ogImageMatch[1] : "NONE");

    const twitterCardMatch = html.match(/<meta[^>]*name=["']twitter:card["'][^>]*content=["']([^"']*)["']/i);
    console.log("TWITTER:CARD:", twitterCardMatch ? twitterCardMatch[1] : "NONE");

    // JSON-LD
    const jsonLdMatches = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
    console.log(`JSON-LD SCRIPTS FOUND: ${jsonLdMatches.length}`);
    for (let i = 0; i < jsonLdMatches.length; i++) {
      try {
        interface JsonLdGraphNode {
          "@type"?: string;
          headline?: string;
          author?: unknown;
          publisher?: { name?: string };
          datePublished?: string;
          dateModified?: string;
          image?: unknown;
        }
        const parsed = JSON.parse(jsonLdMatches[i][1]) as JsonLdGraphNode & {
          "@graph"?: JsonLdGraphNode[];
        };
        const types = parsed["@type"] || (parsed["@graph"] ? parsed["@graph"].map((g) => g["@type"]).join(", ") : "Unknown");
        console.log(`  [Script ${i + 1}] Types: ${types}`);
        if (parsed["@type"] === "NewsArticle" || (parsed["@graph"] && parsed["@graph"].some((g) => g["@type"] === "NewsArticle"))) {
          const articleObj = parsed["@type"] === "NewsArticle" ? parsed : parsed["@graph"]?.find((g) => g["@type"] === "NewsArticle");
          if (articleObj) {
            console.log(`    Headline: ${articleObj.headline}`);
            console.log(`    Author: ${JSON.stringify(articleObj.author)}`);
            console.log(`    Publisher: ${articleObj.publisher?.name}`);
            console.log(`    DatePublished: ${articleObj.datePublished}`);
            console.log(`    DateModified: ${articleObj.dateModified}`);
            console.log(`    Image: ${JSON.stringify(articleObj.image)}`);
          }
        }
      } catch (err) {
        console.error("  JSON-LD parse error:", err);
      }
    }
  }
}

testSeo().catch(console.error);
