import {str,urlInfo} from './report-evidence.mjs';
// Priorities are investigation priorities, not search ranking or indexing guarantees.
const rule=(title,severity,cause,fix,verify)=>({module:'SEO',title,severity,cause,fix,verify});
const head='Inspect the rendered head and the original response in DevTools; repeat the live scan.';
const search='Confirm the intended indexable URL in Search Console URL Inspection.';
const link='Inspect the actual link and destination manually; confirm its intended crawl behavior.';
const schema='Check the original markup against applicable schema.org and Google rich result requirements; test with the Rich Results Test where supported.';
const social='Inspect the intended sharing metadata and verify an actual social preview manually.';
export const SEO_RULES=Object.freeze({
 'document-title':rule('Missing or empty page title','High','An empty title was observed in the rendered document.','Set a descriptive, page-specific title in the template or SEO settings.',head),
 'title-outside-head':rule('HTML title outside the head','Medium','An HTML title element was found outside the head.','Place the document title in the head and use headings for visible content.',head),
 'title-length-review':rule('Title length needs review','Review','A heuristic length range was exceeded; search display is not determined by character count alone.','Write a concise, specific title without arbitrary truncation or keyword stuffing.',head),
 'title-multiple':rule('Multiple title elements','Medium','More than one title element was observed in the head.','Keep a single intended document title; remove duplicate template/plugin output.',head),
 'meta-description':rule('Missing or empty meta description','Medium','The inspected page has no nonempty description or contains a blank description tag.','Provide one useful, page-specific summary if appropriate. Google may choose a different snippet.',head),
 'description-outside-head':rule('Description metadata outside the head','Medium','A description tag was found outside the head.','Move the intended description to the document head.',head),
 'description-length-review':rule('Description length needs review','Review','A heuristic length range was exceeded, not a search engine limit.','Write a clear summary of the page; do not force an exact character count.',head),
 'description-multiple':rule('Multiple meta descriptions','Medium','Multiple description tags were observed.','Choose the intended description and remove redundant output.',head),
 'canonical-missing':rule('No canonical declaration observed','Review','No canonical link was detected in the rendered head; a header declaration or automatic selection may exist.','For duplicate or equivalent URL variants, consider a consistent preferred canonical URL.',search),
 'canonical-outside-head':rule('Canonical link outside the head','Medium','A canonical link was observed outside the head.','Put the intended canonical declaration in a valid document head.',head),
 'canonical-invalid':rule('Invalid canonical destination','High','The canonical lacks a usable HTTP(S) URL.','Use a valid preferred HTTP(S) destination without credentials.',search),
 'canonical-relative':rule('Relative canonical URL','Review','A relative canonical reference was observed.','Prefer an absolute canonical URL to avoid ambiguity.',head),
 'canonical-fragment':rule('Canonical includes a URL fragment','Medium','The canonical points to a fragment.','Use the preferred document URL without a fragment.',search),
 'canonical-other-url':rule('Canonical points to another page','Review','The canonical does not match this rendered URL on the same origin. This may be intentional.','Verify that the destination is the intended equivalent preferred page; avoid changing valid variants.',search),
 'canonical-cross-origin':rule('Canonical points to a different origin','Review','A canonical references a different origin; migrations or syndication may be intentional.','Confirm ownership, equivalence and the intended canonical destination.',search),
 'canonical-http':rule('HTTPS page canonical points to HTTP','High','The canonical uses HTTP on an HTTPS page.','If HTTPS is the preferred version, point to its verified canonical URL and align redirects.',search),
 'canonical-multiple':rule('Multiple canonical declarations','Medium','More than one canonical link was detected.','Keep one consistent canonical declaration in the head and align any HTTP header.',head),
 'canonical-conflicting':rule('Conflicting canonical URLs','High','Multiple distinct canonical destinations were observed.','Choose one preferred URL and remove conflicting declarations.',search),
 'noindex':rule('Noindex directive detected','High','A supported robots meta tag requests exclusion from the relevant search index. It may be intentional.','If the page should be public and indexed, remove the unintended directive; otherwise keep it.',search),
 'robots-nofollow':rule('Page-level nofollow directive','Review','A robots meta rule requests that links not be followed. This may be intentional.','Review the intended link crawling policy before changing it.',search),
 'robots-snippet-restrictions':rule('Search preview restrictions detected','Review','A robots meta rule limits snippets or image indexing.','Confirm that the selected preview/indexing restriction matches your requirements.',search),
 'robots-conflicting':rule('Conflicting robots directives','High','Opposing index/follow directives were observed for a supported crawler.','Remove contradictory directives while retaining intended restrictions; inspect headers as well.',search),
 'canonical-noindex-review':rule('Noindex and another canonical URL','Review','A noindex directive and a non-self canonical were detected together.','Confirm whether you intend exclusion or canonical consolidation; avoid using noindex solely for canonical choice.',search),
 'hreflang-format':rule('Hreflang format needs review','Review','The language token does not match the supported common language/region/script pattern or x-default.','Use a supported language code with an optional script/region, or x-default where appropriate. Verify valid exceptions.',head),
 'hreflang-url':rule('Hreflang destination needs review','Medium','A hreflang URL is invalid, relative or has a fragment.','Use an absolute HTTP(S) URL for the intended localized page.',search),
 'hreflang-outside-head':rule('Hreflang link outside the head','Medium','An hreflang link appeared outside the head.','Place HTML alternate declarations in a valid head, or use a supported sitemap/header method.',head),
 'hreflang-conflicting':rule('Conflicting URLs for one hreflang value','High','One language value maps to multiple distinct URLs.','Choose the intended localized destination for that language value.',search),
 'hreflang-self-review':rule('Hreflang self-reference not observed','Review','The rendered HTML alternates do not include a non-default reference to this URL.','Review the full localized cluster, including self references and reciprocal annotations.',search),
 'h1-missing':rule('No H1 heading observed','Review','No H1 appeared in the inspected main document. This alone is not an indexing or ranking failure.','Use a meaningful top-level heading where appropriate for the page structure.','Review visible headings and accessibility tree.'),
 'h1-multiple':rule('Multiple H1 headings need review','Review','Several H1 headings were observed; multiple H1s are not inherently an SEO violation.','Ensure the main topic and hierarchy are easy to understand.','Review the visible page and heading hierarchy.'),
 'viewport-missing':rule('Viewport metadata missing','Medium','No viewport meta tag was observed.','Set an appropriate responsive viewport for mobile layout.','Inspect actual responsive layout in Device Mode.'),
 'viewport-multiple':rule('Multiple viewport declarations','Medium','Several viewport meta tags were observed.','Keep one intentional responsive viewport declaration.',head),
 'viewport-width-review':rule('Viewport width needs review','Review','The viewport does not explicitly contain width=device-width.','Check responsive layout; use width=device-width when appropriate.','Inspect mobile layout and zoom behavior.'),
 'meta-refresh':rule('Meta refresh detected','Review','A refresh declaration may trigger a redirect or reload.','Review intent; prefer appropriate server redirects for permanent URL changes.','Inspect Network navigation and final status manually.'),
 'base-multiple':rule('Multiple base elements','Review','Several base elements were observed.','Keep the intended base declaration and confirm relative URL resolution.',head),
 'base-url-review':rule('Base URL needs review','Review','A base URL is invalid or resolves to another origin.','Confirm relative links/resources resolve to the intended URLs; remove accidental base output.',link),
 'link-crawlability':rule('Link may not be crawlable','Medium','A link-like anchor has no usable href, an empty/placeholder href, or JavaScript navigation.','For navigation use an anchor with a real resolvable URL; use a button for actions.',link),
 'link-role-crawlability':rule('Custom link-like element needs review','Review','An element with role=link is not an HTML anchor.','Prefer a real anchor with href for navigational links.',link),
 'link-internal-http':rule('Internal link uses HTTP on HTTPS page','Medium','An observed link targets HTTP on the current hostname.','If the verified HTTPS destination is preferred, update the internal link.',link),
 'link-internal-nofollow':rule('Internal link has nofollow','Review','A same-origin link contains nofollow. It may be intentional.','Review whether the internal destination should be discoverable and why nofollow is present.',link),
 'link-internal-tracking':rule('Internal link contains tracking parameters','Review','A selected tracking parameter was detected on a same-origin link.','Avoid unnecessary internal tracking URLs when clean equivalent URLs exist.',link),
 'link-fragment-missing':rule('In-page link target not found','Medium','The current main document has no observed matching id or legacy named anchor. Dynamic targets may not exist yet.','Correct the fragment or provide the intended target; check dynamic states.',link),
 'link-generic-text':rule('Generic link text needs review','Review','A narrow heuristic found generic direct link text. Other context may explain its destination.','Prefer descriptive link wording where appropriate.',link),
 'image-alt-quality-review':rule('Image alt text may be generic','Review','A nonempty alt resembles a file name or generic image label.','For informative images provide a meaningful contextual alternative; keep decorative alternatives empty.','Review each image purpose and accessible name.'),
 'social-preview-review':rule('No social preview metadata observed','Review','No recognized Open Graph or Twitter card metadata was seen. These are sharing enhancements, not ranking requirements.','Add intentional social preview metadata when sharing matters.',social),
 'social-meta-empty':rule('Empty social metadata','Review','A recognized sharing metadata tag is empty.','Set its intended value or remove unused markup.',social),
 'social-url-review':rule('Social preview URL needs review','Review','A sharing URL is invalid or relative.','Use a reachable absolute HTTP(S) URL for the intended preview.',social),
 'twitter-card-review':rule('Unrecognized Twitter card type','Review','The card type is outside the supported common set.','Use a supported card type and verify platform behavior.',social),
 'og-incomplete':rule('Open Graph metadata incomplete','Review','One or more commonly used Open Graph properties were not observed.','Provide the intended page title, description, image, URL and type as applicable.',social),
 'og-image-alt-review':rule('Open Graph image alternative missing','Review','An Open Graph image was observed without an image alternative.','Provide a meaningful og:image:alt for the intended share image.',social),
 'twitter-incomplete':rule('Twitter card metadata needs review','Review','Some common card properties or corresponding Open Graph fallback values were not detected.','Complete the intended card and confirm supported fallback behavior.',social),
 'social-conflict':rule('Conflicting social metadata values','Review','A recognized single-value sharing property has differing declarations.','Remove unintended duplicate metadata and keep the intended value.',social),
 'og-canonical-review':rule('Open Graph URL differs from canonical','Review','The sharing URL and the single observed canonical URL differ.','Check whether the distinction is intended; otherwise align them.',social),
 'jsonld-external':rule('External JSON-LD reference needs review','Review','A JSON-LD script has a src attribute; its content was not fetched.','Verify that supported structured data is available in the page markup.',schema),
 'jsonld-empty':rule('Empty JSON-LD script','Medium','An inline JSON-LD block contains no data.','Remove empty output or provide valid intended structured data.',schema),
 'jsonld-invalid':rule('Invalid JSON-LD syntax','High','Bounded inline content could not be parsed as JSON.','Correct JSON syntax using a serializer; do not insert unescaped user content.',schema),
 'jsonld-shape':rule('JSON-LD document shape needs review','Medium','The parsed top-level value is not a nonempty object or array of objects.','Use an appropriate JSON-LD object or array for the intended structured data.',schema),
 'jsonld-context-review':rule('JSON-LD context needs review','Review','A top-level typed object or graph has no explicit context or identifier.','Provide an appropriate vocabulary context or verify inherited/fully qualified definitions.',schema),
 'jsonld-type-review':rule('JSON-LD type not observed','Review','No nonempty type was observed within the completed bounded object sample.','Verify entity typing and its intended structured data use.',schema),
 'jsonld-properties-review':rule('Structured data properties need review','Review','A supported schema.org type lacks selected common properties in an inspected object; references and eligibility are not resolved.','Review the indicated properties against actual entity data and applicable feature requirements. Do not invent values.',schema),
 'microdata-itemtype':rule('Microdata itemtype needs review','Medium','An itemtype lacks itemscope or contains empty/nonabsolute type URLs.','Declare a valid item scope and appropriate absolute vocabulary type.',schema),
 'microdata-orphan-review':rule('Microdata property scope needs review','Review','An itemprop has no observed ancestor itemscope. An itemref relationship may make it valid.','Verify actual scope and itemref relationships before changing markup.',schema),
 'microdata-itemref':rule('Microdata itemref target not found','Medium','A sampled itemref token has no current matching ID.','Correct missing or outdated references to intended elements.',schema),
 'microdata-type-review':rule('Microdata item type not observed','Review','A top-level itemscope has no itemtype. Untyped microdata may be valid.','Verify the intended type where a structured data feature requires it.',schema)
});
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const int=(v,n)=>Number.isInteger(v)&&v>=0&&v<=n?v:null;
export function normalizeSEO(raw,scope='live'){
 if(!obj(raw)||raw.version!==1||raw.supported!==true||!obj(raw.counts)||!obj(raw.samples))return null;
 const nodeCount=int(raw.nodeCount,scope==='element'?1:4000);if(!nodeCount)return null;
 const checked=new Set((Array.isArray(raw.checked)?raw.checked.slice(0,150):[]).filter(id=>Object.hasOwn(SEO_RULES,id)));
 const partial=raw.partial!==false,issues=[];
 for(const [id,r] of Object.entries(SEO_RULES)){
  const count=int(Object.hasOwn(raw.counts,id)?raw.counts[id]:0,nodeCount);if(!count)continue;
  checked.add(id);
  const rows=(Array.isArray(raw.samples[id])?raw.samples[id].slice(0,Math.min(12,count)):[]).filter(obj).map(v=>({selector:str(v.selector,500),url:urlInfo(v.url)?.display||'',name:str(v.tag,40),fields:(Array.isArray(v.fields)?v.fields.slice(0,3):[]).filter(f=>Array.isArray(f)&&['Characters','Schema properties','Review properties'].includes(f[0])).map(([k,v])=>[k,str(v,350)]),reasons:[]})).filter(x=>x.selector||x.url||x.name);
  // A missing element has no locatable affected node: head/html was only a context anchor.
  for(const row of rows)if(['canonical-missing','h1-missing','viewport-missing','social-preview-review'].includes(id)||(['document-title','meta-description'].includes(id)&&['head','html'].includes(row.name))){
   row.selector='';row.url='';row.contextOnly=true;row.name='Document context';row.reasons.push('The expected element is absent; there is no affected element to locate.');
  }
  issues.push({id,...r,count,evidence:count+' '+(count===1?'observed candidate':'observed candidates')+(partial?' (partial scan)':''),confidence:'Needs verification',source:scope==='element'?'Selected element SEO checks':'Strict rendered SEO snapshot',rows,rowsLimited:count>rows.length});
 }
 const metric=(k,n=4000)=>int(raw[k],n);
 return {issues,checked:[...checked],coverage:{nodeCount,partial,schemaLimited:raw.schemaLimited!==false,jsonBlocks:metric('jsonBlocks'),jsonParsed:metric('jsonParsed',16),schemaChecks:metric('schemaChecks',38400),typedNodes:metric('typedNodes',38400),links:metric('links')}};
}
const shared={
 'document-title':['SEO','Accessibility'],'heading-order':['SEO','Accessibility'],'heading-empty':['SEO','Accessibility'],'image-alt':['SEO','Accessibility'],'image-alt-context':['SEO','Accessibility'],'image-alt-quality-review':['SEO','Accessibility'],'link-name':['SEO','Accessibility'],'link-text':['SEO','Accessibility'],'crawlable-anchors':['SEO'],'link-crawlability':['SEO','Accessibility'],'link-role-crawlability':['SEO','Accessibility'],'link-generic-text':['SEO','Accessibility'],'broken-image':['SEO','Technical','Performance'],'perf-resource-error':['Performance','Technical'],'perf-script-duplicate':['Performance','Technical'],'perf-style-duplicate':['Performance','Technical'],'perf-preload-as':['Performance','Technical'],'perf-preload-duplicate':['Performance','Technical'],'link-fragment-missing':['SEO','Technical'],'canonical-invalid':['SEO','Technical'],'base-url-review':['SEO','Technical'],'base-multiple':['SEO','Technical'],'jsonld-invalid':['SEO','Technical'],'jsonld-external':['SEO','Technical'],'microdata-itemref':['SEO','Technical'],'viewport-missing':['SEO','Technical'],'viewport-multiple':['SEO','Technical'],'referenced-id-duplicate':['Accessibility','Technical'],'label-target':['Accessibility','Technical'],'aria-reference':['Accessibility','Technical'],'sec-sri-format':['Security','Technical'],'sec-sri-cors':['Security','Technical'],'sec-csp-meta-unsupported':['Security','Technical'],'sec-csp-report-only-meta':['Security','Technical'],'sec-header-only-meta':['Security','Technical'],'tech-invalid-form-method':['Technical','Security'],'tech-invalid-crossorigin':['Technical','Security'],'tech-referrer-invalid':['Technical','Security'],'perf-img-oversized':['Performance','SEO'],'http-page':['SEO','Security'],'viewport-zoom':['SEO','Accessibility'],'html-lang':['SEO','Accessibility']
};
export const modulesForIssue=issue=>{const id=String(issue.id||'').replace(/^lh:/,'');return [...new Set([issue.module,...(Object.hasOwn(shared,id)?shared[id]:[])])];};
export const matchesModule=(issue,module)=>module==='All'||modulesForIssue(issue).includes(module);
export const MANUAL_SEO_CHECKS=[
 ['Indexing and crawl access','Verify Search Console URL Inspection, robots.txt, sitemaps, crawl access and the selected canonical. A DOM snapshot cannot establish indexing or rankings.'],
 ['HTTP and destination health','Check status codes, redirect chains, HTTP canonical/X-Robots-Tag headers, and actual link/asset responses in Network or a permitted crawler. No extra requests are made by this scan.'],
 ['Site-wide and localized pages','Check orphan pages, duplicate titles/descriptions/content, pagination, URL variants, internal links and reciprocal hreflang across actual pages.'],
 ['Structured data and content','Test eligibility with supported rich result tools; verify schema references, types, property values, visible content, content accuracy and image descriptions manually.'],
 ['Mobile, performance and page states','Review mobile rendering, content visibility, dynamic navigation, user interactions, real-user Core Web Vitals, frames and shadow DOM separately.']
];
