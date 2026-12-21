// Static, authored examples only. Report values are displayed separately, never inserted into code.
export const STACKS=['HTML / CSS / JS','WordPress / PHP','React','Next.js'];
const snippet=(language,code)=>({language,code});
const html=code=>snippet('HTML',code);
const css=code=>snippet('CSS',code);
const js=code=>snippet('JavaScript',code);
const php=code=>snippet('PHP',code);
const jsx=code=>snippet('JSX',code);
const recipe=(title,when,example,avoid,checks,variants={})=>({title,when,example,avoid,checks,variants});
const recipes={
 lang:recipe('Declare the document language','Only set the actual document language. For multilingual content, mark language changes on the appropriate elements.',html('<html lang="en">\n  <!-- Existing document -->\n</html>'),'Do not use the sample language code if it is not the real document language.',['Confirm the default document language.','Check the generated html attribute.','Test pronunciation with assistive technology.'],{'WordPress / PHP':php('<?php // In an owned theme header template ?>\n<html <?php language_attributes(); ?>>')}),

 lazy:recipe('Lazy-load verified below-fold images','Only when the image is outside the initial viewport and is not the LCP candidate.',html('<img src="/images/gallery.webp" width="1200" height="800" alt="Describe the image" loading="lazy">'),'Do not delay above-fold or confirmed LCP content.',['Verify the image is below the fold.','Check the real LCP candidate.','Test scrolling and image loading.']),
 loading:recipe('Choose consistent loading hints','Determine if the selected image is the confirmed LCP resource or a noncritical below-fold image before choosing one example.',html('<!-- Verified LCP image -->\n<img src="/images/hero.webp" alt="Describe the image" loading="eager" fetchpriority="high">\n<!-- Verified below-fold image -->\n<img src="/images/gallery.webp" alt="Describe the image" loading="lazy">'),'Do not apply both strategies to the same image, and preserve intrinsic dimensions.',['Locate the selected image in Performance.','Choose the matching strategy based on its role.','Recheck request timing and page appearance.']),
 discovery:recipe('Discover the confirmed LCP image early','Use only if Network or the discovery insight confirms the LCP image is discovered late or lazy-loaded.',html('<img src="/images/hero.webp"\n     width="1200" height="675"\n     alt="Describe the meaningful image"\n     loading="eager" fetchpriority="high">'),'Do not prioritize every image, or preload an unverified resource. Replace example dimensions with intrinsic dimensions.', ['Confirm the actual LCP image in Performance.','Ensure it is discoverable in the initial HTML.','Check request priority and start time in Network.'],{
  'WordPress / PHP':php("<?php\n// Use the verified hero attachment ID and generated size.\necho wp_get_attachment_image(\n    $hero_attachment_id, 'large', false,\n    array('loading' => 'eager', 'fetchpriority' => 'high')\n);"),
  React:jsx('<img src="/images/hero.webp" width={1200} height={675}\n  alt="Describe the meaningful image"\n  loading="eager" fetchPriority="high" />'),
  'Next.js':jsx('import Image from "next/image";\n\n// Render in the initial route HTML.\n<Image src="/images/hero.webp" width={1200} height={675}\n  alt="Describe the meaningful image"\n  loading="eager" fetchPriority="high" />')
 }),
 render:recipe('Reduce verified LCP render delay','The available LCP timing suggests delayed rendering. Check Performance for blocking tasks, fonts, styles or a hero hidden until a script finishes. If a reveal dependency is confirmed, render the hero normally in the initial view.',css('/* Apply only to the verified hero selector. */\n.hero {\n  opacity: 1;\n  visibility: visible;\n}\n/* Remove the specific JS-controlled reveal gate, if confirmed. */'),'Do not remove essential CSS, animation, consent or application initialization blindly. A partial breakdown cannot establish the root cause.',['Inspect the LCP element and its first visible frame.','Confirm the exact render dependency in the trace.','Remove only the verified unnecessary delay.','Retest visual behavior and LCP.']),
 transfer:recipe('Reduce verified image transfer size','If the delayed resource is an image, serve appropriately sized compressed variants. Measure quality and network bytes.',html('<img src="/images/photo-800.webp"\n     srcset="/images/photo-400.webp 400w,\n             /images/photo-800.webp 800w,\n             /images/photo-1200.webp 1200w"\n     sizes="(max-width: 600px) 100vw, 50vw"\n     width="1200" height="800"\n     alt="Describe the meaningful image">'),'Do not copy the example sizes literally. Match actual layout slots and aspect ratio; verify the variants exist. Keep confirmed LCP images out of lazy loading.', ['Compare intrinsic and rendered sizes.','Generate variants with acceptable visual quality.','Verify chosen candidate and transferred bytes at multiple widths.'],{
  'WordPress / PHP':php("<?php\n// Use a real Media Library attachment ID.\necho wp_get_attachment_image(\n    $attachment_id, 'large', false,\n    array('sizes' => '(max-width: 600px) 100vw, 50vw')\n);"),
  React:jsx('<img src="/images/photo-800.webp"\n  srcSet="/images/photo-400.webp 400w, /images/photo-800.webp 800w"\n  sizes="(max-width: 600px) 100vw, 50vw"\n  width={800} height={533} alt="Describe the image" />'),
  'Next.js':jsx('import Image from "next/image";\n\n<Image src="/images/photo.webp" width={1200} height={800}\n  sizes="(max-width: 600px) 100vw, 50vw"\n  alt="Describe the meaningful image" />')
 }),
 layout:recipe('Reserve the right layout space','Only when tracing confirms that missing media space contributed to shifts. The shifted element may not be the cause.',html('<img src="/images/photo.webp" class="responsive" width="1200" height="800"\n     alt="Describe the image">\n<style>\n  img.responsive { max-width: 100%; height: auto; }\n</style>'),'Use actual intrinsic dimensions and existing responsive CSS. Do not assign one aspect ratio to every image or hide overflowing content.', ['Inspect the actual shift cluster and source.','Reserve space before the resource loads.','Check at mobile and desktop widths.'],{
  'WordPress / PHP':php("<?php\n// Generated attachment markup includes intrinsic dimensions when available.\necho wp_get_attachment_image($attachment_id, 'large');"),
  React:jsx('<img src="/images/photo.webp" width={1200} height={800}\n  style={{maxWidth: "100%", height: "auto"}} alt="Describe the image" />'),
  'Next.js':jsx('import Image from "next/image";\n\n<Image src="/images/photo.webp" width={1200} height={800}\n  style={{maxWidth: "100%", height: "auto"}} alt="Describe the image" />')
 }),
 alt:recipe('Provide the correct image alternative','Review image purpose in the surrounding context. Informative and decorative images need different alternatives.',html('<!-- Informative image: meaningful, context-specific alt -->\n<img src="/images/team.webp" alt="The design team at work">\n\n<!-- Decorative image: only when it conveys no information -->\n<img src="/images/pattern.svg" alt="">'),'Do not copy sample alt text or use empty alt on meaningful content. Avoid keyword stuffing.', ['Review the image purpose in context.','Verify the resulting accessible name.','Listen with a screen reader.'],{
  'WordPress / PHP':php("<?php\n// Set the attachment alternative text in the Media Library.\n// Verify the actual rendered alt for this placement.\necho wp_get_attachment_image($attachment_id, 'large');"),
  React:jsx('<>\n  <img src="/images/team.webp" alt="The design team at work" />\n  <img src="/images/pattern.svg" alt="" />\n</>'),
  'Next.js':jsx('import Image from "next/image";\n\n<Image src="/images/team.webp" width={800} height={600}\n  alt="The design team at work" />')
 }),
 name:recipe('Give controls descriptive accessible names','Correct the reported control using a native label or visible text that matches its real purpose.',html('<label for="email">Email address</label>\n<input id="email" name="email" type="email">\n<button type="submit">Subscribe</button>\n<a href="/contact">Contact us</a>'),'Do not add arbitrary ARIA labels or change the visual label without matching the accessible name.', ['Inspect the accessible name in Elements.','Use the appropriate native HTML control.','Test keyboard and screen-reader interaction.'],{
  React:jsx('<>\n  <label htmlFor="email">Email address</label>\n  <input id="email" name="email" type="email" />\n  <button type="submit">Subscribe</button>\n</>')
 }),
 focus:recipe('Preserve logical keyboard focus','When positive tabindex artificially reorders keyboard navigation, use DOM order and native interactive elements.',html('<!-- Keep the natural DOM focus order. -->\n<button type="button">Open details</button>\n<a href="/contact">Contact us</a>'),'Do not use tabindex greater than zero to repair visual ordering. Do not remove keyboard access to operable controls.', ['Tab through the complete page.','Confirm logical focus order.','Check that focus is visible and controls are operable.']),
 hidden:recipe('Keep hidden content out of keyboard navigation','If a descendant is focusable inside intentionally hidden content, align visibility and interactivity with the actual open/closed state.',html('<!-- Entire inactive region is hidden until opened. -->\n<section hidden>\n  <button type="button">Choose option</button>\n</section>'),'Do not hide active controls or focusable content from assistive technology alone. Manage focus when opening or closing a dialog.', ['Confirm whether the region should actually be hidden.','Remove hidden controls from keyboard navigation.','Verify focus when the region becomes visible.']),
 opener:recipe('Isolate an external tab when appropriate','For links intentionally opening a separate tab, review whether the destination needs window.opener. Modern browsers often isolate target=_blank already.',html('<a href="https://example.com/" target="_blank" rel="noopener">\n  External documentation (opens in new tab)\n</a>'),'Do not change intentional window relationships without testing the workflow.', ['Confirm the new-tab behavior is needed.','Verify expected opener isolation.','Test the link and accessibility notice.']),
 form:recipe('Verify secure form submission','The form destination must be served securely and actually support HTTPS. Fix the verified server/URL configuration before changing markup.',html('<form action="/contact" method="post">\n  <!-- Existing validated fields and anti-CSRF handling -->\n  <button type="submit">Send</button>\n</form>'),'A relative action does not create HTTPS on an HTTP page. Do not disable existing validation or security controls.', ['Verify the page and submission endpoint use HTTPS.','Check redirects and Network in a test environment.','Preserve validation and anti-CSRF protections.']),
 script:recipe('Defer a verified noncritical script','Use when a trace confirms a noncritical external classic script blocks parsing or initial rendering. Preserve dependency order.',html('<script src="/js/noncritical-feature.js" defer></script>'),'Do not defer every script or change execution order blindly. Modules already defer by default.', ['Find the blocking request and its initiator.','Confirm dependencies and initialization timing.','Test all affected page interactions.'],{
  'WordPress / PHP':php("<?php\n// WordPress 6.3+, use an appropriate hook and real handle.\nadd_action('wp_enqueue_scripts', function () {\n    wp_enqueue_script('feature',\n        get_theme_file_uri('/js/feature.js'),\n        array(), '1.0',\n        array('strategy' => 'defer', 'in_footer' => true)\n    );\n});")
 }),
 split:recipe('Load optional code only when needed','Coverage flags code not used during the recorded state, not necessarily dead code. Use a dynamic import for a genuinely optional, independent feature.',js("const openChart = document.querySelector('#open-chart');\nopenChart?.addEventListener('click', async () => {\n  const { showChart } = await import('./chart.js');\n  showChart();\n});"),'Do not remove code based on one coverage run. Handle production loading failures and duplicate activations as appropriate.', ['Use Coverage across representative routes and states.','Identify an independently loadable feature.','Test first use, repeat use and slower network conditions.'],{
  'WordPress / PHP':php("<?php\nadd_action('wp_enqueue_scripts', function () {\n    // Replace with the template that genuinely needs this asset.\n    if (is_page_template('templates/chart.php')) {\n        wp_enqueue_script('chart-feature',\n            get_theme_file_uri('/js/chart.js'), array(), '1.0', true);\n    }\n});"),
  React:jsx('import { lazy, Suspense } from "react";\nconst Chart = lazy(() => import("./Chart"));\n\n// Render only when needed, inside your component.\n{showChart && <Suspense fallback={<p>Loading chart…</p>}>\n  <Chart />\n</Suspense>}'),
  'Next.js':jsx('"use client";\nimport dynamic from "next/dynamic";\nconst Chart = dynamic(() => import("./Chart"), {\n  loading: () => <p>Loading chart…</p>\n});\n// In your component, render <Chart /> only when needed.')
 }),
 font:recipe('Keep text visible during font loading','If a font blocks text visibility, choose a suitable display strategy and check fallback metrics.',css('@font-face {\n  font-family: "Example Sans";\n  src: url("/fonts/example.woff2") format("woff2");\n  font-display: swap;\n}\nbody { font-family: "Example Sans", Arial, sans-serif; }'),'Swap can introduce layout shifts. Check actual font metrics and avoid preloading every font.', ['Identify the relevant font and affected text.','Check text visibility and fallback layout.','Compare LCP and CLS.']),
 title:recipe('Provide page-specific metadata','Use the actual page topic to write a descriptive title or description. Check the generated head.',html('<title>Project case study | Example Studio</title>\n<meta name="description" content="Overview of the project, approach and outcomes.">'),'Do not duplicate titles/descriptions or keyword-stuff. Metadata does not guarantee a ranking increase.', ['Check the rendered document head.','Write unique metadata for the page.','Verify client-side route changes if applicable.'],{
  'WordPress / PHP':php("<?php\n// In a classic theme: support WordPress-managed document titles.\nadd_action('after_setup_theme', function () {\n    add_theme_support('title-tag');\n});\n// Keep wp_head() in header.php; use one existing SEO metadata system."),
  'Next.js':js('// App Router page/layout server module.\nexport const metadata = {\n  title: "Project case study | Example Studio",\n  description: "Overview of the project, approach and outcomes."\n};')
 }),
 headings:recipe('Use a meaningful heading hierarchy','Check the document outline and use heading levels for structure rather than visual size.',html('<h1>Case study</h1>\n<h2>Project overview</h2>\n<h3>Design approach</h3>'),'Do not add headings solely to satisfy an automated check. Use CSS for visual styling.', ['Review heading order in context.','Match semantic levels to actual sections.','Check screen-reader heading navigation.']),
 links:recipe('Use semantic links for navigation','Use a genuine anchor with a valid destination for navigation; use a button for actions.',html('<a href="/portfolio">View portfolio</a>\n<button type="button">Open filters</button>'),'Do not turn actions into fake links or hide meaningful link text.', ['Verify intended destinations.','Test keyboard operation.','Inspect generated markup.']),
 contrast:recipe('Correct verified contrast','Check computed foreground and background across interaction states. The following is an illustrative high-contrast pair, not a site-specific palette.',css('.body-copy {\n  color: #222222;\n  background-color: #ffffff;\n}'),'Do not rely on this sample for gradients, opacity or imagery. Measure actual states.', ['Measure actual foreground/background contrast.','Test hover, focus and disabled states as applicable.','Repeat the accessibility check.']),
 cache:recipe('Review cache policy for versioned public assets','Inspect the reported URL and Cache-Control. Only content-addressed/versioned, public, immutable assets are candidates for long freshness.',snippet('HTTP response header','Cache-Control: public, max-age=31536000, immutable'),'Never apply this header indiscriminately to HTML, authenticated responses or personal data. Server/CDN configuration is deployment-specific.', ['Confirm asset URL changes whenever content changes.','Inspect current response headers and hosting/CDN behavior.','Apply to a narrow verified static-asset rule and test repeat visits.']),
 doctype:recipe('Use standards-mode HTML','Check the initial document response and ensure a standards-mode doctype.',html('<!doctype html>\n<html lang="en">\n  <!-- Existing document head and body -->\n</html>'),'Do not add a nested doctype or change the document language to the example value.', ['Inspect the served document.','Verify standards mode and existing layout.']),
};
const placement={
 'HTML / CSS / JS':'Edit the original HTML template, stylesheet or JavaScript source, not the generated DevTools markup.',
 'WordPress / PHP':'Use the page’s block settings, a child theme or your own plugin as appropriate. Do not edit WordPress core or a vendor plugin directly.',
 React:'Use the owning component and its styles; check the production build and generated DOM.',
 'Next.js':'Use the owning route or component; review the production build and server-rendered HTML when relevant.'
};
export function implementationLocation(fix,stack){
 if(fix.recipe===recipes.render){
  if(stack==='WordPress / PHP')return 'Review the actual Gutenberg block, hero template, theme stylesheet or animation plugin configuration. If the block is initially invisible, remove only the verified reveal dependency in the owning code/settings.';
  if(stack==='React'||stack==='Next.js')return 'Inspect the component that renders the hero. If a nonessential client effect gates visibility, render the meaningful content in the initial state while preserving required functionality.';
 }
 if(fix.recipe===recipes.cache)return 'Change the narrow static-asset response policy in your hosting or CDN configuration, not the page markup.';
 return placement[stack]||placement[STACKS[0]];
}
const mapping={
 'tech-quirks-mode':'doctype','tech-doctype-review':'doctype','sec-submit-action-http':'form','perf-img-oversized':'transfer','perf-img-offscreen-eager':'lazy','perf-img-viewport-lazy':'discovery','perf-img-viewport-low':'discovery','perf-script-head-sync':'script','html-lang':'lang','h1-missing':'headings','h1-multiple':'headings','description-multiple':'title','title-multiple':'title','title-length-review':'title','description-length-review':'title','image-alt-quality-review':'alt','link-crawlability':'links','link-role-crawlability':'links','link-generic-text':'links',
 'image-alt':'alt','image-alt-context':'alt','image-size':'layout','image-lazy-priority':'loading','positive-tab':'focus','hidden-focus':'hidden','link-opener':'opener','insecure-form':'form',
 'image-delivery-insight':'transfer','uses-optimized-images':'transfer','uses-responsive-images':'transfer','modern-image-formats':'transfer','offscreen-images':'lazy',
 'lcp-discovery-insight':'discovery','prioritize-lcp-image':'discovery','unsized-images':'layout','cls-culprits-insight':'layout','cumulative-layout-shift':'layout','layout-shift-elements':'layout',
 'button-name':'name','link-name':'name','label':'name','custom-control-name':'name','label-target':'name','input-image-alt':'alt','area-alt':'alt','heading-empty':'headings','aria-heading-level':'headings','custom-control-focus':'focus','viewport-zoom':null,'select-name':'name','input-button-name':'name','color-contrast':'contrast','heading-order':'headings','crawlable-anchors':'links','document-title':'title','meta-description':'title',
 'cache-insight':'cache','uses-long-cache-ttl':'cache','render-blocking-insight':'script','render-blocking-resources':'script','unused-javascript':'split','font-display':'font','font-display-insight':'font','doctype':'doctype'
};
const auditId=item=>item.id.startsWith('lh:')?item.id.slice(3):item.id;
export function buildFixes(report,analysis){
 const items=report?.findings??analysis?.result?.issues??[];
 return items.slice(0,350).map(item=>{
  const id=auditId(item),lcp=report?.deep?.lcp;
  const isLcp=['largest-contentful-paint','lcp-breakdown-insight','largest-contentful-paint-element'].includes(id);
  let key=Object.hasOwn(mapping,id)?mapping[id]:null;
  if(isLcp)key=lcp?.largest?.value>0?({render:'render',discovery:'discovery',download:'transfer'})[lcp.largest.id]??null:null;
  const rows=item.rows??[];
  const targets=[...new Set([
   ...(isLcp||key==='discovery'?lcp?.nodes?.map(x=>x.selector||x.name)??[]:[]),
   ...(isLcp?lcp?.resources?.map(x=>x.display)??[]:[]),
   ...(key==='layout'?report?.deep?.cls?.nodes?.map(x=>x.selector||x.name)??[]:[]),
   ...rows.slice(0,6).flatMap(r=>[r.selector,r.url]),
   analysis?.snapshot?.element?.selector
  ].filter(Boolean))].slice(0,4);
  const context=isLcp?(lcp?.largest?'Largest available reported LCP subpart: '+lcp.largest.label+' ('+Math.round(lcp.largest.value)+' ms). '+(lcp.phases?.length<4?'Partial breakdown; missing phases are unknown.':'Timing is not proof of the cause.'):'No supported timing breakdown; investigate the LCP phases before choosing code.'):'';
  return {id:item.id,title:item.title,module:item.module,severity:item.severity,evidence:item.evidence,targets,context,recipe:key?recipes[key]:null,fix:isLcp&&lcp?.largest?.hint?lcp.largest.hint:item.fix,verify:item.verify};
 });
}
export function exampleFor(fix,stack){
 return fix.recipe?(Object.hasOwn(fix.recipe.variants,stack)?{...fix.recipe.variants[stack],specific:true}:{...fix.recipe.example,specific:stack===STACKS[0]}):null;
}
export function reportVerification(fix,baseline,after,comparison){
 if(!baseline)return 'No baseline report. Import a baseline to compare.';
 if(!after)return 'Awaiting after-fix report.';
 if(!comparison?.comparable)return 'Comparison limited: recorded settings or page do not match or are incomplete.';
 const record=after.auditRecords?.[auditId(fix)];
 if(!record||record.state==='Not assessed')return 'Not assessed in after-fix report; no verification.';
 if(record.state==='Pass'||record.state==='Within target')return 'No longer flagged in the comparable run. Repeat tests to confirm.';
 if(record.state==='Finding')return 'Still flagged in the comparable run.';
 return 'Not assessed in after-fix report; no verification.';
}
