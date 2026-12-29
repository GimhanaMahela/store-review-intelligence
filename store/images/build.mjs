// Draws the sample store's product images (original artwork, no stock photos).
// Run from apps/web so Playwright resolves:
//   cd apps/web && node --input-type=module < ../../store/images/build.mjs
import { createRequire } from "node:module";
import path from "node:path";
const { chromium } = createRequire(path.resolve("package.json"))("@playwright/test");
const out = path.resolve("../../store/images");

const defs = `
<filter id="soft" filterUnits="userSpaceOnUse" x="-200" y="-200" width="1600" height="1600"><feGaussianBlur stdDeviation="26"/></filter>
<filter id="blur8" filterUnits="userSpaceOnUse" x="-200" y="-200" width="1600" height="1600"><feGaussianBlur stdDeviation="9"/></filter>
<filter id="fabric" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 -.18"/></filter>
<linearGradient id="steel" x1="0" x2="1"><stop offset="0" stop-color="#7f8b90"/><stop offset=".12" stop-color="#c3ccd0"/><stop offset=".3" stop-color="#f6f9fa"/><stop offset=".48" stop-color="#b9c3c8"/><stop offset=".78" stop-color="#98a4aa"/><stop offset=".92" stop-color="#cfd7da"/><stop offset="1" stop-color="#6f7b80"/></linearGradient>
<linearGradient id="lid" x1="0" x2="1"><stop offset="0" stop-color="#14201c"/><stop offset=".3" stop-color="#46574f"/><stop offset=".6" stop-color="#22312b"/><stop offset="1" stop-color="#0d1512"/></linearGradient>
<linearGradient id="sideShade" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset=".25" stop-color="#000" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
<linearGradient id="downShade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>`;

const page = (a, b, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200"><defs>${defs}
<radialGradient id="bg" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs>
<rect width="1200" height="1200" fill="url(#bg)"/>${body}</svg>`;
const shadow = (cx, cy, rx, ry, o = 0.28) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#10201a" opacity="${o}" filter="url(#soft)"/>`;
const label = (x, y, t, anchor = "middle", size = 32) => `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="Manrope,Inter,Arial,sans-serif" font-weight="600" font-size="${size}" fill="#17231f">${t}</text>`;
// One shape with colour, shading and fabric grain.
let n = 0;
const cloth = (d, color, extra = "") => { const id = `c${n++}`; return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${color}"/><g clip-path="url(#${id})"><rect width="1200" height="1200" filter="url(#fabric)" opacity=".22"/>${extra}</g>`; };
const fold = (d, w = 26, o = 0.13, c = "#000") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" opacity="${o}" filter="url(#blur8)"/>`;
const stitch = (d, c = "#fff", o = 0.45, w = 3) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="9 7" opacity="${o}"/>`;
const line = (d, c, w = 4, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`;

// ---------- T-shirt
const teeBody = "M486 236 C530 292 670 292 714 236 L836 282 C880 300 908 334 930 376 L1022 556 L884 628 L828 536 C826 700 834 850 842 1000 C700 1024 500 1024 358 1000 C366 850 374 700 372 536 L316 628 L178 556 L270 376 C292 334 320 300 364 282 Z";
const tee = (color) => shadow(600, 1010, 300, 34) +
  `<path d="M486 236 C530 214 670 214 714 236 C670 292 530 292 486 236Z" fill="#000" opacity=".5"/><path d="M486 236 C530 214 670 214 714 236 C670 292 530 292 486 236Z" fill="${color}" opacity=".7"/><rect x="574" y="232" width="52" height="24" rx="3" fill="#f4f6f2"/>` +
  cloth(teeBody, color, fold("M372 536 C384 440 376 380 352 330", 24, .2) + fold("M828 536 C816 440 824 380 848 330", 24, .2) + fold("M420 560 C470 640 440 760 470 940", 30, .1) + fold("M770 600 C730 700 760 820 730 960", 34, .11) + fold("M600 420 C580 560 620 700 596 900", 40, .07, "#fff") + fold("M360 1000 L842 1000", 40, .12) + fold("M390 560 L388 980", 22, .12) + fold("M812 560 L816 980", 22, .16)) +
  line("M486 236 C530 292 670 292 714 236", "#000", 3, .25) + line("M470 242 C520 318 680 318 730 242", "#000", 3, .2) +
  stitch("M360 980 C500 1003 700 1003 840 980", "#fff", .4) + stitch("M190 534 L326 606") + stitch("M1010 534 L874 606");
const teeFolded = (color) => shadow(600, 930, 330, 40) +
  cloth("M330 330 C420 300 780 300 870 330 C890 520 892 720 880 910 C700 936 500 936 320 910 C308 720 310 520 330 330Z", color, fold("M330 330 C360 520 350 720 322 910", 40, .16) + fold("M870 330 C846 520 856 720 880 910", 40, .2) + fold("M340 870 L870 870", 36, .14) + fold("M520 480 C500 600 540 720 520 860", 40, .07)) +
  `<path d="M470 316 C510 400 690 400 730 316 C680 300 520 300 470 316Z" fill="#000" opacity=".42"/><path d="M486 314 C526 372 674 372 714 314 C670 302 530 302 486 314Z" fill="${color}" opacity=".75"/>` +
  line("M452 320 C500 428 700 428 748 320", "#000", 3, .22) + stitch("M462 318 C508 414 692 414 738 318", "#fff", .35) +
  `<rect x="556" y="312" width="88" height="42" rx="4" fill="#f4f6f2"/>` + `<text x="600" y="340" text-anchor="middle" font-family="Manrope,Arial" font-weight="700" font-size="20" fill="#17231f">M</text>` +
  `<g transform="translate(640 700) rotate(-6)"><rect width="190" height="120" rx="8" fill="#f4f6f2"/><circle cx="22" cy="22" r="7" fill="${color}"/><text x="95" y="62" text-anchor="middle" font-family="Manrope,Arial" font-weight="700" font-size="25" fill="#17231f">100% cotton</text><text x="95" y="92" text-anchor="middle" font-family="Manrope,Arial" font-size="20" fill="#47564f">180 g/m²</text></g>`;
const arrow = (x1, y1, x2, y2) => `<g stroke="#c2410c" stroke-width="5" fill="none" stroke-linecap="round"><path d="M${x1} ${y1} L${x2} ${y2}"/>${x1 === x2 ? `<path d="M${x1 - 14} ${y1 + 16} L${x1} ${y1} L${x1 + 14} ${y1 + 16} M${x1 - 14} ${y2 - 16} L${x1} ${y2} L${x1 + 14} ${y2 - 16}"/>` : `<path d="M${x1 + 16} ${y1 - 14} L${x1} ${y1} L${x1 + 16} ${y1 + 14} M${x2 - 16} ${y2 - 14} L${x2} ${y2} L${x2 - 16} ${y2 + 14}"/>`}</g>`;
const tag = (x, y, t) => `<g><rect x="${x - 74}" y="${y - 30}" width="148" height="60" rx="30" fill="#fff"/>${label(x, y + 11, t)}</g>`;
const teeMeasure = `<g transform="translate(0 30)">${tee("#a9b8a4")}</g>` + arrow(390, 640, 812, 640) + tag(600, 640, "Chest") + arrow(1090, 270, 1090, 1030) + tag(1090, 650, "Length");

// ---------- Hoodie
const hoodie = (c, dark) => {
  const sleeveL = "M372 372 C312 392 280 440 262 520 L190 892 C186 912 196 924 214 928 L300 946 C318 948 328 940 332 922 L412 620 Z";
  const sleeveR = "M828 372 C888 392 920 440 938 520 L1010 892 C1014 912 1004 924 986 928 L900 946 C882 948 872 940 868 922 L788 620 Z";
  const body = "M470 322 L372 372 C384 470 392 560 388 660 L380 960 C520 984 680 984 820 960 L812 660 C808 560 816 470 828 372 L730 322 C700 400 500 400 470 322Z";
  return shadow(600, 1010, 380, 34) +
    cloth("M600 142 C482 142 436 232 452 330 C500 396 700 396 748 330 C764 232 718 142 600 142Z", c, fold("M480 190 C462 250 470 300 486 340", 30, .22) + fold("M720 190 C738 250 730 300 714 340", 30, .22)) +
    `<path d="M600 196 C520 196 496 262 516 332 C560 384 640 384 684 332 C704 262 680 196 600 196Z" fill="${dark}"/><path d="M600 214 C540 214 520 266 534 322 C570 352 630 352 666 322 C680 266 660 214 600 214Z" fill="#000" opacity=".28"/>` +
    cloth(sleeveL, c, fold("M330 470 C300 600 280 760 240 900", 34, .2) + fold("M400 640 L330 920", 26, .2) + fold("M300 560 L350 600", 18, .16)) +
    cloth(sleeveR, c, fold("M870 470 C900 600 920 760 960 900", 34, .2) + fold("M800 640 L870 920", 26, .2) + fold("M900 560 L850 600", 18, .16)) +
    cloth(body, c, fold("M388 420 C410 560 400 800 392 950", 30, .24) + fold("M812 420 C790 560 800 800 808 950", 30, .24) + fold("M480 470 C500 560 470 640 486 720", 30, .1) + fold("M720 470 C700 560 730 640 714 720", 30, .1)) +
    `<path d="M380 908 C520 932 680 932 820 908 L820 960 C680 984 520 984 380 960Z" fill="${dark}" opacity=".75"/><path d="M200 850 L346 880 L332 926 C328 942 318 948 300 946 L214 928 C196 924 186 912 190 892Z" fill="${dark}" opacity=".6"/><path d="M1000 850 L854 880 L868 926 C872 942 882 948 900 946 L986 928 C1004 924 1014 912 1010 892Z" fill="${dark}" opacity=".6"/>` +
    line("M470 322 C500 400 700 400 730 322", "#000", 4, .3) +
    line("M430 880 L430 760 L520 690 L580 690", "#000", 5, .28) + stitch("M444 880 L444 768 L526 704 L580 704") + line("M770 880 L770 760 L680 690 L620 690", "#000", 5, .28) + stitch("M756 880 L756 768 L674 704 L620 704") +
    `<rect x="586" y="376" width="28" height="600" fill="${dark}"/><path d="M600 380 V972" stroke="#d9dfe0" stroke-width="12" stroke-dasharray="5 5"/><rect x="588" y="396" width="24" height="34" rx="5" fill="#dfe5e6"/><rect x="593" y="426" width="14" height="46" rx="6" fill="#aab4b6"/>` +
    line("M540 366 C536 430 548 470 540 540", "#f1f3ee", 9) + line("M660 366 C664 430 652 480 662 552", "#f1f3ee", 9) + line("M540 520 V548", "#aab4b6", 11) + line("M662 532 V560", "#aab4b6", 11);
};
let teeth = ""; for (let y = 0; y < 1200; y += 34) teeth += `<rect x="556" y="${y}" width="50" height="17" rx="5" fill="#d3dadb"/><rect x="594" y="${y + 17}" width="50" height="17" rx="5" fill="#b4bfc1"/>`;
const zipDetail = `<rect width="1200" height="1200" fill="#2f7fe0"/><rect width="1200" height="1200" filter="url(#fabric)" opacity=".4"/>${fold("M200 0 C260 400 160 800 240 1200", 120, .16)}${fold("M1000 0 C920 400 1040 800 960 1200", 120, .18)}
<rect x="480" width="240" height="1200" fill="#1d4f94"/><rect x="480" width="240" height="1200" filter="url(#fabric)" opacity=".5"/>${stitch("M456 0 V1200", "#fff", .6, 6)}${stitch("M744 0 V1200", "#fff", .6, 6)}${teeth}
<g><rect x="516" y="452" width="168" height="230" rx="30" fill="#10201a" opacity=".35" filter="url(#blur8)"/><path d="M536 440 H664 C684 440 690 456 686 474 L660 640 C656 658 646 664 630 664 H570 C554 664 544 658 540 640 L514 474 C510 456 516 440 536 440Z" fill="url(#steel)"/><rect x="574" y="480" width="52" height="120" rx="16" fill="#77848a"/><rect x="560" y="570" width="80" height="240" rx="30" fill="url(#steel)"/><rect x="584" y="720" width="32" height="60" rx="16" fill="#1d4f94"/></g>`;

// ---------- Bottle
const bottle = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">
<path d="M-60 -372 C-60 -452 60 -452 60 -372" fill="none" stroke="#22312b" stroke-width="26"/><path d="M-60 -372 C-60 -452 60 -452 60 -372" fill="none" stroke="#5b6e65" stroke-width="6" transform="translate(-5 -4)"/>
<rect x="-92" y="-374" width="184" height="104" rx="18" fill="url(#lid)"/>${Array.from({ length: 11 }, (_, i) => `<rect x="${-80 + i * 15.2}" y="-356" width="5" height="72" rx="2" fill="#000" opacity=".35"/>`).join("")}
<rect x="-80" y="-272" width="160" height="22" fill="url(#steel)"/><rect x="-80" y="-272" width="160" height="22" fill="#000" opacity=".22"/>
<path d="M-80 -252 H80 C90 -210 150 -196 150 -120 V390 C150 420 134 434 106 434 H-106 C-134 434 -150 420 -150 390 V-120 C-150 -196 -90 -210 -80 -252Z" fill="url(#steel)"/>
<path d="M-150 360 H150 V390 C150 420 134 434 106 434 H-106 C-134 434 -150 420 -150 390Z" fill="#000" opacity=".16"/><path d="M-150 -120 H150" stroke="#000" opacity=".08" stroke-width="4"/>
<g transform="translate(0 90)" fill="none" stroke="#33423c" stroke-width="7" stroke-linejoin="round" opacity=".8"><path d="M-56 30 L-14 -40 L10 -4 L26 -26 L58 30Z"/></g><text x="0" y="168" text-anchor="middle" font-family="Manrope,Arial" font-weight="700" font-size="24" letter-spacing="3" fill="#33423c" opacity=".85">750 ML</text></g>`;
const lidDetail = shadow(600, 1010, 380, 40) + `<g transform="translate(600 1290) scale(2.15)"><path d="M-80 -252 H80 C90 -210 150 -196 150 -120 V390 H-150 V-120 C-150 -196 -90 -210 -80 -252Z" fill="url(#steel)"/><rect x="-80" y="-318" width="160" height="68" fill="url(#steel)"/><g stroke="#5d696e" stroke-width="5" opacity=".7"><path d="M-80 -300 L80 -292 M-80 -284 L80 -276 M-80 -268 L80 -260"/></g><ellipse cx="0" cy="-318" rx="80" ry="15" fill="#5d696e"/><ellipse cx="0" cy="-316" rx="70" ry="11" fill="#1a2422"/></g>
<g transform="translate(600 420) rotate(-9) scale(2.15)"><path d="M-60 -92 C-60 -166 60 -166 60 -92" fill="none" stroke="#22312b" stroke-width="24"/><rect x="-92" y="-96" width="184" height="98" rx="18" fill="url(#lid)"/>${Array.from({ length: 11 }, (_, i) => `<rect x="${-80 + i * 15.2}" y="-80" width="5" height="68" rx="2" fill="#000" opacity=".35"/>`).join("")}<rect x="-72" y="2" width="144" height="16" rx="5" fill="#e8a317"/><rect x="-66" y="16" width="132" height="24" rx="4" fill="#33423c"/></g>` ;
const layer = (x, y, t, x2) => `<path d="M${x} ${y} H${x2}" stroke="#17231f" stroke-width="3"/><circle cx="${x}" cy="${y}" r="8" fill="#c2410c"/>${label(x2 + 16, y + 11, t, "start", 34)}`;
const cutaway = shadow(420, 1050, 200, 34) + `<g transform="translate(420 600)">${bottle(0, 0, 1.02)}<path d="M4 -190 H60 C92 -170 116 -160 116 -112 V396 H4Z" fill="#eef2f1" stroke="#6b777c" stroke-width="5"/><path d="M4 -176 H52 C82 -158 98 -148 98 -108 V378 H4Z" fill="#cfe8f3"/><path d="M4 -60 H98 V378 H4Z" fill="#7cc0de"/><g fill="#e6f5fb" stroke="#a9d8ea" stroke-width="3"><rect x="18" y="-74" width="38" height="38" rx="7" transform="rotate(12 37 -55)"/><rect x="54" y="-30" width="34" height="34" rx="7" transform="rotate(-14 71 -13)"/><rect x="16" y="4" width="34" height="34" rx="7" transform="rotate(20 33 21)"/></g></g>` +
  layer(536, 400, "Steel outer wall", 640) + layer(526, 560, "Vacuum gap", 640) + layer(500, 760, "18/8 steel inside", 640);

// ---------- Backpack
const packBody = "M600 214 C756 214 842 282 854 420 L880 900 C884 968 850 1004 784 1006 H416 C350 1004 316 968 320 900 L346 420 C358 282 444 214 600 214Z";
const pack = () => shadow(600, 1022, 330, 36, .34) +
  line("M530 226 C530 140 670 140 670 226", "#17231f", 28) + line("M530 226 C530 146 670 146 670 226", "#4b5d55", 6, .8) +
  cloth("M330 560 C282 580 262 640 264 720 L270 880 C272 930 300 950 336 950Z", "#24493d", fold("M320 580 L320 940", 30, .3)) + cloth("M870 560 C918 580 938 640 936 720 L930 880 C928 930 900 950 864 950Z", "#24493d", fold("M880 580 L880 940", 30, .3)) +
  cloth(packBody, "#2f5f50", `<path d="${packBody}" fill="url(#sideShade)"/><path d="${packBody}" fill="url(#downShade)"/>` + fold("M420 300 C400 420 420 480 400 560", 30, .12)) +
  line("M392 470 C404 330 470 276 600 276 C730 276 796 330 808 470", "#17231f", 13) + line("M392 470 C404 330 470 276 600 276 C730 276 796 330 808 470", "#7e9389", 3) + line("M808 470 L816 520", "#e8a317", 12) +
  `<rect x="556" y="352" width="88" height="54" rx="8" fill="#17231f"/><path d="M576 392 L592 366 L602 380 L609 370 L624 392Z" fill="none" stroke="#e8a317" stroke-width="5" stroke-linejoin="round"/>` +
  cloth("M404 560 H796 C816 560 826 572 828 592 L842 880 C844 920 826 940 788 940 H412 C374 940 356 920 358 880 L372 592 C374 572 384 560 404 560Z", "#376d5c", `<rect x="340" y="540" width="520" height="420" fill="url(#downShade)"/>` + fold("M380 930 L820 930", 34, .22)) +
  line("M404 560 H796 C816 560 826 572 828 592 L842 880 C844 920 826 940 788 940 H412 C374 940 356 920 358 880 L372 592 C374 572 384 560 404 560Z", "#17231f", 4, .4) +
  line("M400 636 H800", "#17231f", 13) + line("M400 636 H800", "#7e9389", 3) + line("M430 636 L424 690", "#e8a317", 12) + stitch("M392 720 H808", "#fff", .25) +
  `<rect x="440" y="470" width="24" height="98" fill="#17231f"/><rect x="736" y="470" width="24" height="98" fill="#17231f"/><rect x="430" y="506" width="44" height="26" rx="5" fill="#4b5d55"/><rect x="726" y="506" width="44" height="26" rx="5" fill="#4b5d55"/>`;
const packBack = shadow(600, 1022, 330, 36, .34) + line("M530 226 C530 140 670 140 670 226", "#17231f", 28) +
  cloth(packBody, "#24493d", `<path d="${packBody}" fill="url(#sideShade)"/>`) +
  `<rect x="420" y="330" width="360" height="600" rx="44" fill="#1b372f"/>` + Array.from({ length: 6 }, (_, i) => `<rect x="${i % 2 ? 612 : 444}" y="${360 + Math.floor(i / 2) * 186}" width="144" height="166" rx="26" fill="#2c5548"/>`).join("") +
  cloth("M470 262 C400 280 356 380 344 520 C336 640 344 760 372 850 L434 850 C414 740 414 640 428 540 C440 440 476 360 540 312Z", "#376d5c", fold("M430 320 C380 440 370 640 396 840", 20, .16, "#fff")) + cloth("M730 262 C800 280 844 380 856 520 C864 640 856 760 828 850 L766 850 C786 740 786 640 772 540 C760 440 724 360 660 312Z", "#376d5c", fold("M770 320 C820 440 830 640 804 840", 20, .16, "#fff")) +
  line("M403 850 C396 900 380 930 352 960", "#17231f", 20) + line("M797 850 C804 900 820 930 848 960", "#17231f", 20) + `<rect x="382" y="834" width="44" height="34" rx="6" fill="#17231f"/><rect x="774" y="834" width="44" height="34" rx="6" fill="#17231f"/>` + line("M398 500 H802", "#17231f", 14) + `<rect x="570" y="484" width="60" height="32" rx="7" fill="#e8a317"/>`;
const packOpen = shadow(600, 1040, 380, 36, .34) + `<g transform="rotate(3 600 500)"><rect x="392" y="150" width="416" height="560" rx="22" fill="#a9b4b6"/><rect x="404" y="162" width="392" height="536" rx="14" fill="#c9d2d3"/><circle cx="600" cy="410" r="24" fill="#a9b4b6"/></g><rect x="300" y="330" width="150" height="360" rx="8" fill="#e8a317"/><rect x="318" y="330" width="10" height="360" fill="#b87e0c"/><rect x="812" y="270" width="60" height="400" rx="14" fill="url(#steel)"/><rect x="820" y="224" width="44" height="54" rx="8" fill="url(#lid)"/>` +
  cloth("M262 500 C400 556 800 556 938 500 L960 930 C962 990 930 1020 870 1022 H330 C270 1020 238 990 240 930Z", "#2f5f50", `<rect x="230" y="480" width="740" height="560" fill="url(#sideShade)"/>`) + line("M262 500 C400 556 800 556 938 500", "#17231f", 16) + line("M262 500 C400 556 800 556 938 500", "#7e9389", 4) +
  cloth("M340 680 H860 L872 910 C872 940 856 954 830 954 H370 C344 954 328 940 328 910Z", "#376d5c", "") + line("M340 680 H860", "#17231f", 12) + line("M340 680 H860", "#7e9389", 3) + line("M380 680 L374 736", "#e8a317", 12);

const images = {
  "tshirt-front": page("#f3f5ef", "#d9dfd5", tee("#6f8a6a")),
  "tshirt-folded": page("#eef1ec", "#cfd8d0", teeFolded("#6f8a6a")),
  "tshirt-measure": page("#ffffff", "#e6ebe4", teeMeasure),
  "hoodie-blue": page("#f1f4f7", "#d3dce4", hoodie("#2f7fe0", "#1d4f94")),
  "hoodie-green": page("#f2f5f0", "#d5ddd3", hoodie("#3f9a5f", "#24613b")),
  "hoodie-zip": page("#fff", "#fff", zipDetail),
  "bottle-front": page("#eef3f3", "#c7d3d3", shadow(600, 1052, 190, 30, .4) + bottle(600, 616, 1)),
  "bottle-lid": page("#eef3f3", "#c7d3d3", lidDetail),
  "bottle-inside": page("#ffffff", "#e1e9e9", cutaway),
  "backpack-front": page("#f4f3ec", "#dcdccd", pack()),
  "backpack-straps": page("#f4f3ec", "#dcdccd", packBack),
  "backpack-open": page("#f4f3ec", "#dcdccd", packOpen),
};
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 1200, height: 1200 } });
for (const [name, svg] of Object.entries(images)) {
  await p.setContent(`<body style="margin:0">${svg}</body>`);
  await p.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 86 });
}
await browser.close();
