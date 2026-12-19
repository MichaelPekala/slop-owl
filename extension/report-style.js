const reportStyle = `
:host{all:initial;scroll-margin-top:12px}
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
.card{--tone:#5742df;--tint:#f3f1ff;container-type:inline-size;position:relative;color-scheme:light;direction:ltr;text-align:left;font:17px/1.4 "Amazon Ember",Arial,system-ui,sans-serif;color:#16181f;background:var(--tint);border:3px solid var(--tone);border-radius:12px;overflow:hidden;overflow-wrap:break-word;transition:border-color .6s}
.card[data-state=bad]{--tone:#b42318;--tint:#fff3f1}
.card[data-state=unsure]{--tone:#9a5200;--tint:#fff7e8}
.card[data-state=ok]{--tone:#1b7046;--tint:#f0faf4}
.card[data-state=unknown]{--tone:#525a6b;--tint:#f5f6f8}
svg{display:block;flex:none}
h3,p,ul,blockquote{margin:0;padding:0}
button{font:inherit;cursor:pointer;color:inherit}
button:focus-visible{outline:4px solid #8c79ff;outline-offset:2px}
#bar{position:relative;display:flex;align-items:center;gap:12px;width:100%;min-height:68px;margin:0;padding:9px 16px;border:0;background:var(--tone);color:#fff;text-align:left;transition:background-color .6s}
#bar:hover #cue{background:#fff;color:var(--tone)}
#bar:focus-visible{outline:4px solid #ffd257;outline-offset:-5px}
.owl{width:38px;height:38px}
.mark{flex:none;--cut:var(--tone)}
.mark svg{width:34px;height:34px;color:#fff}
.spinner{display:block;width:32px;height:32px;border-radius:50%;border:5px solid #ffffff59;border-top-color:#fff;animation:spin 1s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.words{flex:1 1 0;min-width:0}
#headline{display:block;font-size:22px;line-height:1.2;font-weight:700}
#summary{display:block;font-size:17px;line-height:1.3;margin-top:2px}
.meter{flex:0 0 190px;background:#fff;color:#16181f;border-radius:9px;padding:6px 10px 9px;font-size:16px;line-height:1.3}
.meter .label{display:block;white-space:nowrap}
.track{display:block;height:13px;margin-top:4px;border-radius:7px;background:#dcdfe6;overflow:hidden}
.track i{display:block;height:100%;width:0;border-radius:7px;background:var(--tone);transition:width .6s,background-color .6s}
#cue{display:flex;align-items:center;gap:6px;flex:none;font-weight:700;border:2px solid #fff;border-radius:9px;padding:8px 12px}
#cue svg{width:18px;height:18px;transition:transform .2s}
[aria-expanded=true] #cue svg{transform:rotate(180deg)}
#progress{position:absolute;left:0;right:0;bottom:0;height:6px;background:#ffffff40}
#progress i{display:block;height:100%;background:#fff;transition:width .4s}
#panel{padding:16px;--cut:#fff}
h3{font-size:18px;line-height:1.3}
#pictures{margin-top:16px;background:#fff;border:1px solid #d9dbe2;border-radius:10px;padding:14px}
.tiles{display:flex;flex-wrap:wrap;gap:12px;margin:10px 0 16px}
.tiles:empty{display:none}
.tiles button{--mark:#5a6274;width:150px;padding:0;border:4px solid var(--mark);border-radius:10px;overflow:hidden;background:#fff;cursor:zoom-in}
.tiles [data-state=ok]{--mark:#1b7046}
.tiles [data-state=maybe]{--mark:#9a5200}
.tiles [data-state=likely]{--mark:#b42318}
.tiles [data-state=waiting]{border-style:dashed}
.tiles button:hover{box-shadow:0 0 0 3px var(--mark)}
.tiles img{display:block;width:100%;height:110px;object-fit:contain}
.tiles span{display:flex;align-items:center;justify-content:center;gap:6px;min-height:32px;background:var(--mark);color:#fff;font-size:15px;font-weight:700;padding:4px;--cut:var(--mark)}
.tiles svg{width:18px;height:18px}
#more button{margin-top:10px;min-height:48px;padding:9px 18px;font-weight:700;border-radius:10px;border:2px solid #5742df;background:#5742df;color:#fff}
#walking{position:fixed;z-index:2147483647;top:16px;left:50%;transform:translateX(-50%);padding:16px 26px;border-radius:12px;background:#5742df;color:#fff;font:700 21px/1.3 "Amazon Ember",Arial,system-ui,sans-serif;box-shadow:0 4px 24px #0007}
ul{list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}
li{min-width:0;background:#fff;border:1px solid #d9dbe2;border-radius:10px;padding:14px}
.title{display:flex;align-items:center;gap:9px}
.title svg{width:26px;height:26px}
.text{margin-top:8px;font-weight:700}
.detail,.note{color:#3c414f;font-size:16px}
.detail{margin-top:8px}
.title .ok{color:#1b7046}.title .bad{color:#b42318}.title .unsure{color:#9a5200}.title .unknown{color:#6a7182}
blockquote{margin-top:10px;padding:8px 12px;background:var(--tint);border-left:5px solid var(--tone)}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:16px}
.actions:not(:has(button:not([hidden]))){display:none}
.actions button,li button,dialog button{min-height:48px;padding:9px 18px;font-weight:700;border-radius:10px;border:2px solid #5742df;background:#fff;color:#4632c4}
.actions button:hover,dialog button:hover{background:#efecff}
li .strong{width:100%;margin-top:10px;background:#5742df;color:#fff}
li .strong:hover{background:#4632c4}
li a{display:block;margin-top:10px;padding:9px 14px;min-height:48px;font-weight:700;text-align:center;text-decoration:none;border:2px solid #5742df;border-radius:10px;color:#4632c4}
li a:hover{background:#efecff}
li a:focus-visible{outline:4px solid #8c79ff;outline-offset:2px}
button:disabled{opacity:.75;cursor:wait}
.note{margin-top:14px}
dialog{direction:ltr;color-scheme:light;font:18px/1.4 "Amazon Ember",Arial,system-ui,sans-serif;color:#16181f;background:#fff;border:0;border-radius:14px;padding:16px;width:min(94vw,1100px);height:94vh;max-width:none;max-height:none;margin:auto}
dialog[open]{display:flex;flex-direction:column;gap:12px}
dialog::backdrop{background:#000c}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:22px}
.top button{font-size:18px;flex:none}
dialog img{flex:1 1 0;min-height:0;width:100%;object-fit:contain}
.turn{display:flex;justify-content:center;gap:12px}
@container(max-width:820px){
  #bar{flex-wrap:wrap}
  .words{flex-basis:calc(100% - 110px)}
  .meter{flex:1 1 0}
  ul{grid-template-columns:1fr}
}
@container(max-width:430px){
  #bar{padding:10px 12px 14px}
  .owl{display:none}
  .words{flex-basis:calc(100% - 60px)}
  #headline{font-size:20px}
  .meter{min-width:130px}
  .tiles button{width:calc(50% - 6px)}
}
@media(prefers-reduced-motion:reduce){.spinner{animation-duration:4s}.card,#bar,.track i,#progress i,#cue svg{transition:none}}
`;
