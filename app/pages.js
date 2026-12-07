// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Dart Browser. Part of Dart Browser Tools: https://github.com/dartbrowser/dart-browser-tools
/* Information pages (about, privacy, terms, contact, FAQ, open source, security) and the per-tool FAQ.
   Used by the app at runtime and by build.mjs to pre-render the same text into static HTML.
   Placeholders: {N} tools, {NCATS} categories, {REPO} source URL, {LAUNCH} browser launch, {UPDATED} date, {CREDITS} library list. */
(function () {
  var DT = window.DT = window.DT || {};
  var UPDATED = '7 December 2026';
  var P = {};

  P['about-tools'] = {
    nav: 'About', title: 'About Dart Browser Tools', desc: 'Who makes Dart Browser Tools, why every tool runs in your browser, and how the open-source project works.',
    lede: '{N} free tools for images, PDFs, data, code, files and media. They run on your device, never upload your files, and are open source.',
    html: '' +
      '<div class="dt-stats"><div><b>{N}</b><span>tools</span></div><div><b>{NCATS}</b><span>categories</span></div><div><b>0</b><span>files uploaded</span></div><div><b>GPL-3.0</b><span>open source</span></div></div>' +
      '<h2>What it is</h2>' +
      '<p>Dart Browser Tools is a free toolbox for everyday digital chores: compressing a photo before you email it, merging and signing PDFs, turning a spreadsheet into JSON, trimming a voice memo, generating a strong password. Every tool runs inside your browser tab. The files you drop and the text you paste are processed by your own device and are never sent to us or anyone else.</p>' +
      '<h2>What we believe</h2>' +
      '<div class="dt-principles">' +
      '<div><h3>Local by default</h3><p>There is no server that receives your files. The only thing your browser downloads from us is the code of the tool you open.</p></div>' +
      '<div><h3>Private by design</h3><p>No accounts, no cookies, no analytics, no ads and no third-party scripts. Favourites and recent tools stay in your browser.</p></div>' +
      '<div><h3>Free, without catches</h3><p>No sign-up, no watermarks, no daily limits and no “pro” tier. The only limit is your device’s memory.</p></div>' +
      '<div><h3>Open source</h3><p>The full source is on <a href="{REPO}">GitHub</a> under the GPL-3.0 licence. Read it, run it yourself, or help improve it.</p></div>' +
      '<div><h3>Works offline</h3><p>Tools are cached after your first visit. Save all of them in Settings and they keep working on a plane.</p></div>' +
      '<div><h3>Light and fast</h3><p>Each tool loads only the code it needs, so even large image and PDF jobs start in a moment.</p></div>' +
      '</div>' +
      '<h2>Who makes it</h2>' +
      '<p>Dart Browser Tools is built by the team behind <a href="/browser.html">Dart Browser</a>, a Chromium-based browser with a local-first AI agent and hardware-bound cryptography. The full browser is coming in <b>{LAUNCH}</b>. We are a small team based in Delhi, India, with colleagues in San Francisco.</p>' +
      '<p>The tools are our way of showing what “local-first” means in practice: useful software that respects your data because it never takes it.</p>' +
      '<h2>How it is built</h2>' +
      '<p>The app is a static website: plain HTML, CSS and JavaScript, with no framework and no back end. Heavy lifting uses features built into modern browsers — Canvas for images, Web Crypto for hashing and encryption, Web Audio for sound, MediaRecorder for video — plus a handful of well-known open-source libraries that we host ourselves. See <a href="/tools-open-source/">Open source</a> for the full list.</p>' +
      '<h2>Get in touch</h2>' +
      '<p>Found a bug or missing a tool? Open an issue on <a href="{REPO}/issues">GitHub</a> or write to <a href="mailto:team@dartbrowser.com">team@dartbrowser.com</a>. More ways to reach us are on the <a href="/tools-contact/">contact page</a>.</p>'
  };

  P['tools-privacy'] = {
    nav: 'Privacy', title: 'Privacy policy — Dart Browser Tools', h1: 'Privacy policy', desc: 'How Dart Browser Tools handles your data: files are processed on your device and never uploaded; no cookies, accounts or analytics.',
    lede: 'The short version: the tools run on your device. We never receive your files, your text or your results.',
    html: '' +
      '<p class="dt-meta">Last updated {UPDATED} · Applies to the tools at dartbrowser.com (the pages under /tools/ and the category pages). The <a href="/privacy.html">Dart Browser privacy policy</a> covers the browser and the rest of the website.</p>' +
      '<div class="dt-callout"><b>In one minute</b><ul>' +
      '<li>Files you open and text you paste are processed inside your browser. They are not uploaded to us or to anyone else.</li>' +
      '<li>No accounts, no cookies, no analytics, no advertising and no third-party scripts.</li>' +
      '<li>Your favourites, recent tools and settings are stored only in your browser. You can clear them at any time.</li>' +
      '<li>Like every website, our hosting provider keeps short-lived server logs when your browser downloads the site.</li>' +
      '</ul></div>' +
      '<h2>1. Who we are</h2>' +
      '<p>Dart Browser Tools is provided by Dart Browser, LG-41, A 2/3, Lusa Tower, Azadpur, Delhi 110033, India (“we”, “us”). For privacy questions write to <a href="mailto:legal@dartbrowser.com">legal@dartbrowser.com</a>.</p>' +
      '<h2>2. What happens to the files and text you use</h2>' +
      '<p>When you choose, drop or paste a file, your browser reads it into the memory of your own device. The tool processes it there with JavaScript and the browser’s built-in features, and the result is offered to you as a download or shown on the page. None of this content is transmitted to our servers — there is no server-side processing at all. When you close or reload the tab, the content is released from memory.</p>' +
      '<p>You can verify this yourself: open your browser’s developer tools, watch the Network tab while you use a tool, or disconnect from the internet after the page has loaded. The source code is public on <a href="{REPO}">GitHub</a>.</p>' +
      '<h2>3. What is stored on your device</h2>' +
      '<ul><li><b>Preferences</b> — theme, sidebar state and whether to remember tool options.</li>' +
      '<li><b>Favourites and recent tools</b> — the names of tools, not your files.</li>' +
      '<li><b>Tool options</b> — if “remember options” is on, the settings you chose in each tool.</li>' +
      '<li><b>Drafts</b> — a few editors (for example the Markdown editor, JSON Studio, code playgrounds and the LaTeX editor) keep your latest draft so it survives a reload.</li>' +
      '<li><b>Offline cache</b> — a service worker stores the site’s own code, fonts and libraries so the tools load fast and work offline. It never stores your files.</li></ul>' +
      '<p>This data lives in your browser’s local storage and cache for this website. It is not sent to us. To remove it, use <b>Settings → Clear all local data</b> or clear this site’s data in your browser.</p>' +
      '<h2>4. Camera, microphone and screen</h2>' +
      '<p>Some tools (screen recorder, webcam recorder, voice recorder, microphone and webcam tests, tuner, sound meter, webcam photo) ask your browser for permission to use a camera, microphone or your screen. They do so only after you press a start button. The streams are handled inside the tab, recordings are saved only to your device, and nothing is transmitted. You can revoke the permission at any time in your browser’s site settings.</p>' +
      '<h2>5. Information our hosting provider sees</h2>' +
      '<p>To deliver the website, our hosting provider (Netlify, Inc.) receives standard request information when your browser downloads pages and files: IP address, browser user agent, requested URL, referrer and time. This is used to serve the site, keep it secure and diagnose problems. It is kept for a limited period (typically up to 30 days) and is never combined with anything you do inside a tool, because we never receive that.</p>' +
      '<h2>6. Cookies, analytics and advertising</h2>' +
      '<p>The tools set no cookies and include no analytics, tracking pixels, advertising, social-media widgets or other third-party scripts. All fonts, icons and libraries are served from dartbrowser.com.</p>' +
      '<h2>7. When something leaves your device</h2>' +
      '<ul><li><b>Links you follow.</b> Some results contain links (for example a map link in the EXIF viewer, or links to GitHub). Opening them takes you to another website, which has its own privacy policy.</li>' +
      '<li><b>Online voices in Text to Speech.</b> On-device voices are used by default. If you deliberately switch on “online” voices, your browser sends the text to its own vendor (such as Google, Microsoft or Apple) to synthesise speech, under that vendor’s privacy terms.</li>' +
      '<li><b>Emails you send us.</b> If you contact us, we receive your email and use it only to reply.</li></ul>' +
      '<h2>8. Legal bases and your rights</h2>' +
      '<p>Because we do not receive the content you process, there is nothing for us to access, correct or delete. For server logs we rely on our legitimate interest in operating a secure website. Depending on where you live (for example under the GDPR, UK GDPR, India’s Digital Personal Data Protection Act 2023 or US state laws) you may have rights to access, correct, delete or object to processing of personal data we hold about you. Write to <a href="mailto:legal@dartbrowser.com">legal@dartbrowser.com</a> and we will respond within 30 days.</p>' +
      '<h2>9. Children</h2>' +
      '<p>The tools are general-purpose utilities and are not directed at children under 13. We do not knowingly collect personal data from children.</p>' +
      '<h2>10. Changes</h2>' +
      '<p>If we change how the tools handle data, we will update this page and the date above. Material changes will also be noted in the project’s release notes on GitHub.</p>' +
      '<h2>11. Contact</h2>' +
      '<p>Privacy questions: <a href="mailto:legal@dartbrowser.com">legal@dartbrowser.com</a><br>Post: Dart Browser, LG-41, A 2/3, Lusa Tower, Azadpur, Delhi 110033, India</p>'
  };

  P['tools-terms'] = {
    nav: 'Terms', title: 'Terms of use — Dart Browser Tools', h1: 'Terms of use', desc: 'The terms for using the free Dart Browser Tools at dartbrowser.com.',
    lede: 'Plain terms for free tools: use them for anything lawful, keep your originals, and check results that matter.',
    html: '' +
      '<p class="dt-meta">Last updated {UPDATED} · These terms apply to the tools at dartbrowser.com. The <a href="/terms.html">Dart Browser Terms of Service</a> apply to the browser and our other services.</p>' +
      '<h2>1. Agreement</h2>' +
      '<p>Dart Browser Tools (the “Tools”) are provided by Dart Browser, incorporated in India with its registered address at LG-41, A 2/3, Lusa Tower, Azadpur, Delhi 110033, India. By using the Tools you agree to these terms. Where these terms and the Dart Browser Terms of Service differ about the Tools, these terms apply.</p>' +
      '<h2>2. The Tools are free</h2>' +
      '<p>The Tools are free to use for personal and commercial work. No account is required. We may add, change or remove tools at any time; copies cached on your device keep working offline.</p>' +
      '<h2>3. Open-source licence</h2>' +
      '<p>The source code is licensed under the <a href="https://www.gnu.org/licenses/gpl-3.0.html">GNU General Public License v3.0</a> and published at <a href="{REPO}">{REPO}</a>. Nothing in these terms limits the rights the GPL gives you over the code. These terms govern your use of the hosted website. Bundled third-party libraries remain under their own licences, listed on the <a href="/tools-open-source/">open-source page</a>. The names “Dart Browser” and “Dart Browser Tools” and our logos are trademarks and are not licensed under the GPL.</p>' +
      '<h2>4. Your content</h2>' +
      '<p>You keep all rights to the files and text you use with the Tools. Because processing happens on your device, we never receive, store or use your content.</p>' +
      '<h2>5. Acceptable use</h2>' +
      '<p>Use the Tools only for lawful purposes and only with content you have the right to use. In particular, do not use them to:</p>' +
      '<ul><li>remove passwords, restrictions or protection from documents you are not authorised to access;</li>' +
      '<li>infringe copyright, trademarks or other people’s rights, or create forged or misleading documents;</li>' +
      '<li>harass, deceive or harm others;</li>' +
      '<li>overload, probe or disrupt the website or its infrastructure, or circumvent its security.</li></ul>' +
      '<h2>6. Accuracy and responsibility</h2>' +
      '<p>We build the Tools carefully and test them, but results can be wrong or incomplete. Calculators (for example loans, tax, interest, health and fitness) give estimates for information only and are not financial, legal, medical or other professional advice. Always keep your original files, and check important results before you rely on them — for example that a redacted PDF hides what you intended, or that a converted file opens correctly. If you encrypt a file or PDF, keep the password safe: we cannot recover it.</p>' +
      '<h2>7. No warranty</h2>' +
      '<p>The Tools are provided “as is” and “as available”, without warranties of any kind, express or implied, including merchantability, fitness for a particular purpose and non-infringement. We do not warrant that the Tools will be uninterrupted, error-free or secure.</p>' +
      '<h2>8. Limitation of liability</h2>' +
      '<p>To the maximum extent permitted by law, Dart Browser will not be liable for any indirect, incidental, special, consequential or punitive damages, or for loss of data, profits or business, arising from your use of the free Tools. Because the Tools are free, our total liability for any claim relating to them is limited to US$100, consistent with the Dart Browser Terms of Service. Nothing in these terms excludes liability that cannot be excluded by law, including under mandatory consumer-protection law in your country.</p>' +
      '<h2>9. Governing law</h2>' +
      '<p>These terms are governed by the laws of India. The courts of Delhi, India have exclusive jurisdiction, except where mandatory consumer-protection law in your jurisdiction requires otherwise. We prefer to resolve problems informally first — write to <a href="mailto:legal@dartbrowser.com">legal@dartbrowser.com</a>.</p>' +
      '<h2>10. Changes and contact</h2>' +
      '<p>We may update these terms; the date above shows the latest version. Continued use after a change means you accept the updated terms. Questions: <a href="mailto:legal@dartbrowser.com">legal@dartbrowser.com</a>.</p>'
  };

  P['tools-contact'] = {
    nav: 'Contact', title: 'Contact — Dart Browser Tools', h1: 'Contact', desc: 'Report a bug, request a tool, report a security issue or just say hi to the team behind Dart Browser Tools.',
    lede: 'Dart Browser Tools is built by the Dart Browser team. Every message is read by a person, usually within a working day.',
    html: '' +
      '<div class="dt-contact-a"><a class="dt-btn primary lg" href="mailto:team@dartbrowser.com">team@dartbrowser.com</a><a class="dt-btn lg" href="{REPO}/issues">Open an issue on GitHub</a></div>' +
      '<div class="dt-cards3">' +
      '<div class="dt-ccard"><h3>Report a bug</h3><p>Tell us which tool, what you did, what you expected and what happened, plus your browser and device. Please don’t attach private files — describe them or send a harmless sample.</p><p><a href="{REPO}/issues/new">GitHub issue →</a> · <a href="mailto:team@dartbrowser.com?subject=Bug%20report">Email →</a></p></div>' +
      '<div class="dt-ccard"><h3>Request a tool</h3><p>Missing something? Describe the job you need done. If it can run privately in a browser, we’ll consider building it — or you can contribute it yourself.</p><p><a href="{REPO}/issues/new">Suggest on GitHub →</a> · <a href="mailto:team@dartbrowser.com?subject=Tool%20request">Email →</a></p></div>' +
      '<div class="dt-ccard"><h3>Security issue</h3><p>Found a vulnerability? Please report it privately so we can fix it before it is public. We reply within two working days.</p><p><a href="mailto:security@dartbrowser.com">security@dartbrowser.com →</a></p></div>' +
      '<div class="dt-ccard"><h3>Privacy &amp; legal</h3><p>Questions about our privacy policy, terms or licences, and data-protection requests.</p><p><a href="mailto:legal@dartbrowser.com">legal@dartbrowser.com →</a></p></div>' +
      '<div class="dt-ccard"><h3>Press</h3><p>Interviews, product information and assets for Dart Browser and Dart Browser Tools.</p><p><a href="mailto:press@dartbrowser.com">press@dartbrowser.com →</a></p></div>' +
      '<div class="dt-ccard"><h3>Say hi</h3><p>Feedback, ideas, or just telling us the tools saved you some time — all welcome.</p><p><a href="mailto:team@dartbrowser.com">team@dartbrowser.com →</a></p></div>' +
      '</div>' +
      '<h2>Where we are</h2>' +
      '<p><b>Dart Browser</b><br>LG-41, A 2/3, Lusa Tower, Azadpur<br>Delhi 110033, India</p>' +
      '<p>Also on <a href="https://github.com/dartbrowser">GitHub</a> and <a href="https://linkedin.com/company/dart-browser">LinkedIn</a>. For the browser itself, see the main <a href="/contact.html">Dart Browser contact page</a>.</p>'
  };

  P['tools-faq'] = {
    nav: 'FAQ', title: 'Frequently asked questions — Dart Browser Tools', h1: 'Frequently asked questions', desc: 'Answers about privacy, offline use, file limits, supported browsers and the open-source code of Dart Browser Tools.',
    lede: 'Quick answers about how the tools work.',
    faq: [
      ['Is Dart Browser Tools really free?', 'Yes. Every tool is free with no account, no watermark and no daily limit. There is no paid tier.'],
      ['Are my files uploaded anywhere?', 'No. Files are read and processed by your own browser and never sent to a server. You can check this in your browser’s developer tools (Network tab) or by going offline after the page loads.'],
      ['Do you use cookies, analytics or ads?', 'No. The tools set no cookies and load no analytics, advertising or third-party scripts. Favourites and recent tools are stored only in your browser. See the <a href="/tools-privacy/">privacy policy</a>.'],
      ['Does it work offline?', 'Yes. Tools you have opened are cached automatically. To use every tool offline, open <a href="/settings/">Settings</a> and choose “Save every tool for offline use”. You can also install the site as an app from your browser menu.'],
      ['Which browsers and devices are supported?', 'Current versions of Chrome, Edge, Firefox and Safari on Windows, macOS, Linux, Android and iOS. A few tools depend on newer browser features: for example screen recording needs a desktop browser, and HEIC images can only be opened in Safari.'],
      ['How large can my files be?', 'There is no fixed limit. The practical limit is your device’s memory: a modern laptop handles PDFs with hundreds of pages and images of 50+ megapixels; phones have less room.'],
      ['Why does a video tool take as long as the video?', 'Video tools re-encode with your browser’s built-in recorder, which works in real time. Keep the tab in front while it works. Video to GIF, frame extraction and screenshots are much faster because they seek through the video instead.'],
      ['Is it safe to use with confidential documents?', 'The tools never transmit your content, which makes them a good fit for contracts, statements and IDs. As with any software, keep your browser up to date, be careful with browser extensions that can read web pages, and keep your original files.'],
      ['Is the code open source? Can I host it myself?', 'Yes. The full source is on <a href="{REPO}">GitHub</a> under the GPL-3.0 licence. It is a static site, so you can build it and host it on any web server or open it straight from disk. See <a href="/tools-open-source/">Open source</a>.'],
      ['How do I report a bug or request a tool?', 'Open an issue on <a href="{REPO}/issues">GitHub</a> or email <a href="mailto:team@dartbrowser.com">team@dartbrowser.com</a>. Please don’t attach private files.'],
      ['Who makes Dart Browser Tools?', 'The team building <a href="/browser.html">Dart Browser</a>, a Chromium-based browser with a local-first AI agent. The full browser is coming in {LAUNCH}. Read more <a href="/about-tools/">about us</a>.']
    ]
  };

  P['tools-open-source'] = {
    nav: 'Open source', title: 'Open source — Dart Browser Tools (GPL-3.0)', h1: 'Open source', desc: 'Dart Browser Tools is free software under the GPL-3.0 licence. Source code, self-hosting, contributing and third-party credits.',
    lede: 'Every line of Dart Browser Tools is public. Read it, run it, change it and share it under the GNU GPL v3.0.',
    html: '' +
      '<div class="dt-contact-a"><a class="dt-btn primary lg dt-gh-btn" href="{REPO}">View on GitHub</a><a class="dt-btn lg" href="{REPO}/blob/main/LICENSE">Read the licence</a></div>' +
      '<h2>Your freedoms under the GPL-3.0</h2>' +
      '<ul><li><b>Use</b> the tools for any purpose, personal or commercial.</li>' +
      '<li><b>Study</b> how they work — the source is the code your browser runs, without a build-time framework.</li>' +
      '<li><b>Share</b> copies with anyone.</li>' +
      '<li><b>Improve</b> them and publish your changes. If you distribute a modified version, you must share its source under the same licence.</li></ul>' +
      '<p>The licence covers the code. The names “Dart Browser” and “Dart Browser Tools” and our logos are trademarks — if you publish your own version, please give it your own name and logo.</p>' +
      '<h2>Run it yourself</h2>' +
      '<p>You need Node.js 18 or newer; there are no npm packages to install.</p>' +
      '<pre>git clone {REPO}.git\ncd dart-browser-tools\nnpm run build    # writes the site to dist/\nnpm run serve    # http://localhost:8080</pre>' +
      '<p>The <code>dist/</code> folder is a static site: host it on any web server, drop it on Netlify, or open <code>dist/index.html</code> straight from disk.</p>' +
      '<h2>Contribute</h2>' +
      '<p>Bug reports, tool ideas and pull requests are welcome on <a href="{REPO}/issues">GitHub</a>. A tool is a small declaration in <code>app/tools/&lt;area&gt;.js</code>; the README explains the format and how to run the headless-browser tests.</p>' +
      '<h2>Third-party software</h2>' +
      '<p>These open-source libraries are bundled unmodified and served from dartbrowser.com. Their licence texts are in <code>/app/vendor/</code>.</p>' +
      '{CREDITS}'
  };

  P['tools-security'] = {
    nav: 'Security', title: 'Security — Dart Browser Tools', h1: 'Security', desc: 'How Dart Browser Tools protects your data, how sensitive operations work, and how to report a vulnerability.',
    lede: 'The safest server is the one that never receives your data. Here is how the tools are built and how to report a problem.',
    html: '' +
      '<h2>Architecture</h2>' +
      '<ul><li><b>No back end.</b> The site is static files. There is no API, database or upload endpoint that could leak your content.</li>' +
      '<li><b>No third-party code at runtime.</b> Libraries, fonts and icons are self-hosted; no CDNs, analytics or ad networks are loaded.</li>' +
      '<li><b>Isolated by your browser.</b> Each tool runs in the page sandbox your browser already enforces for every website.</li>' +
      '<li><b>Open to inspection.</b> The source on <a href="{REPO}">GitHub</a> is the code we deploy.</li></ul>' +
      '<h2>How sensitive tools work</h2>' +
      '<ul><li><b>Passwords, keys and random values</b> come from the browser’s cryptographically secure generator (<code>crypto.getRandomValues</code>).</li>' +
      '<li><b>Hashing, HMAC and encryption</b> use the browser’s Web Crypto API (SHA-2, AES-GCM with PBKDF2, RSA, ECDSA and Ed25519 where supported).</li>' +
      '<li><b>PDF passwords</b> use the standard AES-128 PDF encryption understood by every PDF reader.</li>' +
      '<li><b>PDF redaction</b> rebuilds redacted pages as images, so the hidden text is removed rather than covered.</li>' +
      '<li><b>Metadata removal</b> re-encodes images and strips PDF document information and XMP metadata.</li></ul>' +
      '<h2>Good practice on your side</h2>' +
      '<ul><li>Keep your browser up to date.</li><li>Be careful with browser extensions that can read every page you visit.</li><li>On a shared computer, use <a href="/settings/">Settings → Clear all local data</a> when you are done.</li><li>Check important outputs — for example, that a redacted PDF hides what you intended.</li></ul>' +
      '<h2>Report a vulnerability</h2>' +
      '<p>Email <a href="mailto:security@dartbrowser.com">security@dartbrowser.com</a> with a description, steps to reproduce and the affected tool or page. Please give us a reasonable time to fix the issue before disclosing it publicly, don’t access other people’s data, and don’t run tests that degrade the service. We acknowledge reports within two working days and credit researchers who wish to be named.</p>' +
      '<p>Scope: the tools at dartbrowser.com and the <a href="{REPO}">dart-browser-tools</a> repository. For the browser and our other services, see the main <a href="/security.html">Dart Browser security page</a>.</p>'
  };

  /* routes in display order */
  DT.PAGE_ORDER = ['about-tools', 'tools-faq', 'tools-open-source', 'tools-security', 'tools-privacy', 'tools-terms', 'tools-contact'];
  DT.PAGES = P;
  DT.PAGES_UPDATED = UPDATED;
  DT.fillPage = function (s, ctx) {
    return String(s || '').replace(/\{N\}/g, ctx.n).replace(/\{NCATS\}/g, ctx.ncats).replace(/\{REPO\}/g, ctx.repo).replace(/\{LAUNCH\}/g, ctx.launch).replace(/\{UPDATED\}/g, UPDATED).replace(/\{CREDITS\}/g, function () {
      return '<ul class="dt-credits">' + (ctx.credits || []).map(function (l) { return '<li><b>' + l[0] + '</b> — ' + l[1] + ' <span>' + l[2] + '</span></li>'; }).join('') + '</ul>';
    });
  };
  DT.faqHtml = function (list) { return list.map(function (q) { return '<details class="dt-faq-i"><summary>' + q[0] + '</summary><div>' + q[1] + '</div></details>'; }).join(''); };

  /* per-tool FAQ, written from the tool's own metadata */
  DT.toolFaq = function (t, catName, kind) {
    var fileKind = /files|image/.test(kind), name = String(t.n).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    var q = [
      ['How do I use ' + name + '?', fileKind ? 'Open the tool, drop your file onto the page (or click to choose it), adjust the options and download the result. It takes a few seconds and nothing is uploaded.' : 'Open the tool, type or paste your input and adjust the options; the result updates as you go and can be copied or downloaded.'],
      ['Is ' + name + ' free?', 'Yes — free, with no sign-up, no watermark and no usage limits.'],
      [fileKind ? 'Are my files uploaded to a server?' : 'Is my data sent anywhere?', name + ' runs entirely in your browser on your own device, so ' + (fileKind ? 'your files are' : 'what you enter is') + ' never uploaded to us or anyone else.'],
      ['Does it work offline and on my phone?', 'Yes. After the first visit it works without a connection, in any modern browser on Windows, macOS, Linux, Android or iOS.'],
      ['Is ' + name + ' open source?', 'Yes. It is part of Dart Browser Tools, published under the GPL-3.0 licence on <a href="{REPO}">GitHub</a>.']
    ];
    return q;
  };
  DT.howTo = function (kind) {
    if (/files|image/.test(kind)) return [['Add your file', 'Drop it on the page, paste it, or click to choose it.'], ['Adjust the options', 'Change the settings; the preview updates instantly.'], ['Download the result', 'Save it to your device. Nothing is uploaded at any point.']];
    if (kind === 'custom') return [['Open the tool', 'Everything loads in this tab — no install, no account.'], ['Work on your device', 'Your input stays in the browser while you work.'], ['Save or copy', 'Download or copy the result when you are done.']];
    return [['Enter your input', 'Type, paste or pick the values you need.'], ['See the result instantly', 'It updates as you change the options.'], ['Copy or download', 'Take the result with you. Nothing leaves your device.']];
  };
})();
