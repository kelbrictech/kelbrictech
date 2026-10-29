/* KELBRIC Discovery Pass — public showroom journey.
 * No server authentication or analytics are implemented in this static build.
 * Product status and feature descriptions reflect reviewed repository READMEs.
 */
(function () {
  "use strict";

  var CATALOG = {
    stayvia: {
      name:"STAYVIA", tagline:"Hospitality, streamlined.",
      status:"Design approved · Build underway", image:"production-assets/stayvia.webp",
      summary:"An integrated hotel-management and booking platform for a single property. Its design covers reservations, front desk, housekeeping, billing and operations.",
      evidence:"DESIGN approved; BUILD in progress. No public working demo has been verified.",
      audienceLabel:"What type of accommodation do you manage?",
      audience:[["boutique","Boutique hotel","A smaller, independently managed property"],["hotel","Hotel","A single-property hotel operation"],["resort","Resort or lodging property","Accommodation with additional guest services"]],
      needLabel:"What would you improve first?",
      needs:[["reservations","Reservations & room availability","Track bookings and room availability","Availability → Reservation → Payment → Confirmation"],["frontdesk","Guest check-in & front desk","Organize arrivals and room assignment","Confirmation → Check-In → Room Allocation"],["housekeeping","Housekeeping & room readiness","Coordinate room turnover","Checkout → Housekeeping → Room Ready"],["billing","Billing & payments","Trace charges, payments and invoices","POS Charge → Folio → Payment → Invoice"]],
      repo:null
    },
    healthnote: {
      name:"HEALTHNOTE", tagline:"Your health. In your hands.",
      status:"Prototype · Synthetic data only", image:"production-assets/healthnote.webp",
      summary:"A mobile-first, patient-owned lab information tracker prototype with local OCR and chronological records. Use demonstration data only.",
      evidence:"Prototype; no password, encrypted vault or recovery. Never upload actual patient records.",
      audienceLabel:"What best describes your interest?",
      audience:[["patient","Personal product exploration","Understanding the patient-owned record concept"],["practice","Healthcare workflow research","Exploring record-organization workflows"],["partner","Technology or product partnership","Considering a privacy-first health product"]],
      needLabel:"What interests you most?",
      needs:[["records","Record organization","Viewing lab history in one place","Local archive → Timeline → Review"],["capture","Source capture","OCR and attachment provenance","Capture → Source → Timestamp"],["export","Selective exports","Sharing selected information","Records → Selection → PDF export"]],
      repo:"https://github.com/kelbrictech/HEALTHNOTE-by-KELBRICTECH"
    },
    fitinerary: {
      name:"FITINERARY", tagline:"Plan healthy. Live fully.",
      status:"Client-side planning application", image:"production-assets/fitinerary.webp",
      summary:"An adult meal-planning tool that generates a 7-day plan, scaled recipes, a grocery list and a downloadable PDF. Estimates are for general planning.",
      evidence:"Client-side planning tool; not medical advice.",
      audienceLabel:"Who would use this tool?",
      audience:[["personal","Individual users","Personal meal planning"],["coach","Wellness or coaching service","Exploring an adapted planning workflow"],["group","Community or organization","Considering structured meal-plan tools"]],
      needLabel:"Which capability is most relevant?",
      needs:[["plans","Seven-day meal plans","Meal scheduling and cuisine filters","Inputs → 21-meal plan"],["recipes","Recipe portioning","Scaled ingredients and quantities","Recipe → Portion → Ingredients"],["grocery","Grocery and PDF exports","Aggregated shopping lists and reports","Plan → Grocery list → PDF"]],
      repo:"https://github.com/kelbrictech/FITINERARY"
    },
    praktista: {
      name:"PRAKTISTA", tagline:"Rehearse. Improve. Belong.",
      status:"Showroom concept · Demo not verified", image:"production-assets/praktista-reference-placeholder.webp",
      summary:"A KELBRIC showroom concept centered on rehearsal, improvement and belonging.",
      evidence:"No public build or feature-complete demo verified for this showroom listing.",
      audienceLabel:"Who are you exploring this for?",
      audience:[["solo","Individual performer","Personal rehearsal interests"],["group","Performance group","Group practice and collaboration"],["education","School or educator","Learning and rehearsal workflows"]],
      needLabel:"Which question matters most?",
      needs:[["practice","Practice workflow","What a structured rehearsal experience might include","Needs discovery → Concept discussion"],["collaboration","Collaboration","What a group experience might require","Needs discovery → Concept discussion"],["opportunity","Product partnership","Discuss a proposed application","Business brief → Consultation"]],
      repo:null
    },
    creatoready: {
      name:"Creato’Ready", tagline:"Content, in any size.",
      status:"Static creative-tool package", image:"production-assets/creatoready.webp",
      summary:"A creator-focused local media-processing package designed for image and video export. Its repository includes Cloudflare Pages packaging and acceptance checks.",
      evidence:"Deployment package documented; live performance and deployment have not been independently verified here.",
      audienceLabel:"Where do you create content?",
      audience:[["creator","Independent creator","Personal social-media output"],["brand","Brand or small business","Consistent publishing workflow"],["agency","Creative team or agency","Repeated content production"]],
      needLabel:"Which workflow would help most?",
      needs:[["images","Image export","Prepare images for publishing","Input → Resize → Export"],["video","Video export","Process shorter videos in-browser","Video → Edit → Export"],["offline","Local-first processing","Keep source files on your device","Local input → Local output"]],
      repo:"https://github.com/kelbrictech/CREATOREADY"
    }
  };
  var TIMELINES = [
    ["urgent","As soon as possible","An immediate operational need"],
    ["soon","Within 3 months","Evaluating solutions"],
    ["research","Just researching","Exploring possibilities"]
  ];
  var STORAGE_KEY = "kelbric.discovery.browserpass.v1";
  var TOKEN_KEY="kelbric.discovery.serverpass.v1";
  var API_BASE="https://br-snowy-recipe-a1zg9qyq-kelbricapi.compute.c-1.ap-southeast-1.aws.neon.tech";
  async function api(path,opts){
    var r=await fetch(API_BASE+path,Object.assign({headers:{"Content-Type":"application/json"}},opts||{}));
    var data=await r.json().catch(function(){return {};});
    if(!r.ok)throw new Error(data.error||"The showroom service is unavailable.");
    return data;
  }
  function token(){try{return localStorage.getItem(TOKEN_KEY)||"";}catch(e){return "";}}
  async function activate(){
    try{
      var t=token();
      if(t){
        try{await api("/v1/passes/me",{headers:{Authorization:"Bearer "+t}});}
        catch(expired){localStorage.removeItem(TOKEN_KEY);t="";}
      }
      if(!t){var v=await api("/v1/passes",{method:"POST",body:"{}"});t=v.pass_token;localStorage.setItem(TOKEN_KEY,t);}
      if(!savePass())throw new Error("Unable to save your pass in this browser.");
      navigate(6);
      api("/v1/events",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+t},body:JSON.stringify({app_id:appId,event_type:"brief"})}).catch(function(){});
    }catch(e){setNotice(e.message);}
  }
  async function resume(){
    var saved=savedForApp(),t=token();
    if(!saved||!t){setNotice("There is no saved pass on this device.");return;}
    try{
      await api("/v1/passes/me",{headers:{Authorization:"Bearer "+t}});
      state.profile=saved.profile;state.need=saved.need;state.timeline=saved.timeline;state.route="business";navigate(6);
    }catch(e){try{localStorage.removeItem(TOKEN_KEY);}catch(ignore){}setNotice("This pass expired. Activate a new one.");}
  }
  var params = new URLSearchParams(window.location.search);
  var appId = (params.get("app") || "showroom").toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(CATALOG, appId) && appId !== "showroom") appId = "showroom";
  var product = CATALOG[appId] || null;
  var state = {step:0, route:null, profile:null, need:null, timeline:null};
  var stage = document.getElementById("discovery-stage");
  var notice = "";
  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g,function (c) {
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
    });
  }
  function safeReadPass() {
    try {
      var saved=JSON.parse(localStorage.getItem(STORAGE_KEY)||"null");
      return saved && typeof saved==="object" && saved.version===1 && saved.apps && typeof saved.apps==="object" ? saved : {version:1,apps:{}};
    } catch (e) { return {version:1,apps:{}}; }
  }
  function savePass() {
    var saved=safeReadPass();
    saved.apps[appId]={profile:state.profile,need:state.need,timeline:state.timeline,updatedAt:new Date().toISOString()};
    try {localStorage.setItem(STORAGE_KEY,JSON.stringify(saved));return true;} catch(e) {return false;}
  }
  function savedForApp() {
    var entry=safeReadPass().apps[appId];
    if (!entry || !product) return null;
    var p=product.audience.some(function(x){return x[0]===entry.profile;});
    var n=product.needs.some(function(x){return x[0]===entry.need;});
    var t=TIMELINES.some(function(x){return x[0]===entry.timeline;});
    return p&&n&&t ? entry : null;
  }
  function getItem(list,id) {return list.find(function(x){return x[0]===id;})||null;}
  function updateProduct() {
    if (product) {
      document.title=product.name+" — KELBRIC Discovery Pass";
      document.getElementById("product-name").textContent=product.name;
      document.getElementById("product-tagline").textContent=product.tagline;
      document.getElementById("product-status").textContent=product.status;
      document.getElementById("product-image").src=product.image;
    } else {
      document.title="Showroom — KELBRIC Discovery Pass";
      document.getElementById("product-name").textContent="THE SHOWROOM";
      document.getElementById("product-tagline").textContent="Explore what KELBRIC is building.";
      document.getElementById("product-status").textContent="Five featured products";
      document.getElementById("product-image").src="production-assets/hero-architecture.webp";
    }
  }
  function renderChoices(rows,selected) {
    return '<div class="option-list">'+rows.map(function(o) {
      var chosen=o[0]===selected;
      return '<button class="option" type="button" data-choice="'+escapeHTML(o[0])+'" aria-pressed="'+chosen+'"><span class="option-content"><strong>'+escapeHTML(o[1])+'</strong><small>'+escapeHTML(o[2])+'</small></span><span class="marker" aria-hidden="true"></span></button>';
    }).join("")+'</div>';
  }
  function action(label,id,primary) {
    return '<button type="button" class="btn '+(primary?"btn-primary":"btn-secondary")+'" data-action="'+escapeHTML(id)+'">'+escapeHTML(label)+(primary?'<span class="arrow" aria-hidden="true">→</span>':"")+'</button>';
  }
  function actions(back,forwardLabel,forwardAction) {
    return '<div class="actions">'+(back?action("← Back","back",false):"")+action(forwardLabel,forwardAction,true)+'</div>';
  }
  function selectedSummary() {
    var p=getItem(product.audience,state.profile);
    var n=getItem(product.needs,state.need);
    var t=getItem(TIMELINES,state.timeline);
    return {profile:p,need:n,timeline:t};
  }
  function briefText() {
    var s=selectedSummary();
    return [
      "KELBRIC TECHNOLOGIES — DISCOVERY BRIEF",
      "Product: "+product.name,
      "Business context: "+s.profile[1],
      "Priority: "+s.need[1],
      "Desired timing: "+s.timeline[1],
      "Relevant design / workflow: "+s.need[3],
      "Product status: "+product.status,
      "Evidence note: "+product.evidence,
      "",
      "Request: Discuss this use case and product availability with KELBRIC Technologies.",
      "Generated in the browser. No information has been submitted to KELBRIC."
    ].join("\n");
  }
  function briefHTML(preview) {
    var s=selectedSummary();
    return '<div class="info-card"><div class="brief-grid">'+
      '<div><p class="info-label">Business context</p><p class="info-value">'+escapeHTML(s.profile[1])+'</p></div>'+
      '<div><p class="info-label">Primary need</p><p class="info-value">'+escapeHTML(s.need[1])+'</p></div>'+
      '<div><p class="info-label">Project timing</p><p class="info-value">'+escapeHTML(s.timeline[1])+'</p></div>'+
      '<div><p class="info-label">Product status</p><p class="info-value">'+escapeHTML(product.status)+'</p></div>'+
      (!preview?'<div class="brief-divider"></div><div class="wide"><p class="info-label">Relevant product / design workflow</p><p class="workflow">'+escapeHTML(s.need[3])+'</p></div><div class="wide"><p class="info-label">Current verification</p><p class="info-value">'+escapeHTML(product.evidence)+'</p></div>':"")+
      '</div></div>';
  }
  function galleryHTML() {
    return '<p class="section-kicker">PRODUCT DISCOVERY</p><h2>Which idea brings you here?</h2><p class="lede">Choose a featured app to open its guided showroom experience.</p><div class="gallery">'+
      Object.keys(CATALOG).map(function(id){var x=CATALOG[id];return '<a href="discovery.html?app='+id+'"><strong>'+escapeHTML(x.name)+'</strong><small>'+escapeHTML(x.tagline)+'</small></a>';}).join("")+
      '</div><p class="fineprint">This is an interactive discovery experience. Product implementations vary in maturity.</p>';
  }
  function render() {
    var max=7;
    var pct=product ? Math.round(((Math.min(state.step,6)+1)/max)*100):100;
    document.getElementById("progress-fill").style.width=pct+"%";
    document.getElementById("step-count").textContent=product ? String(Math.min(state.step+1,7)).padStart(2,"0")+" / 07":"SHOWROOM";
    if (!product) {stage.innerHTML=galleryHTML();return;}
    var out="";
    if (state.step===0) {
      out='<p class="section-kicker">WELCOME TO '+escapeHTML(product.name)+'</p><h2>What brings you here?</h2>'+
        '<p class="lede">'+escapeHTML(product.summary)+'</p>'+
        renderChoices([["business","I have a business need","Get a brief tailored to your situation"],["explore","I am curious","Discover the product and its current capabilities"],["collaborate","I want to collaborate","Discuss a project or partnership"]],state.route);
      if(savedForApp()&&token())out+='<p class="fineprint">You have a saved server-issued pass on this device.</p><div class="actions">'+action("Resume saved brief","resume",false)+'</div>';
      out+=actions(false,"Continue","continue");
    } else if (state.step===1) {
      out='<p class="section-kicker">01 / BUSINESS PROFILE</p><h2>'+escapeHTML(product.audienceLabel)+'</h2><p class="lede">A little context helps us give you a more relevant starting point.</p>'+renderChoices(product.audience,state.profile)+actions(true,"Continue","continue");
    } else if (state.step===2) {
      out='<p class="section-kicker">02 / YOUR PRIORITY</p><h2>'+escapeHTML(product.needLabel)+'</h2><p class="lede">Choose the one area that matters most to your business or project.</p>'+renderChoices(product.needs,state.need)+actions(true,"Continue","continue");
    } else if (state.step===3) {
      out='<p class="section-kicker">03 / TIMING</p><h2>When are you looking for a solution?</h2><p class="lede">This helps us understand your situation. There is no commitment.</p>'+renderChoices(TIMELINES,state.timeline)+actions(true,"Prepare my brief","continue");
    } else if (state.step===4) {
      out='<p class="section-kicker">YOUR PRELIMINARY BRIEF</p><h2>We have a starting point.</h2><p class="lede">Here is what we have understood from your answers.</p>'+briefHTML(true)+
        '<p class="notice">This is a proposed use case based on '+escapeHTML(product.name)+' documentation. It does not promise that every requested feature is already implemented.</p>'+
        actions(true,"Unlock complete brief","continue");
    } else if (state.step===5) {
      out='<p class="section-kicker">DISCOVERY PASS / SERVER EDITION</p><h2>Unlock your complete brief.</h2>'+
        '<p class="lede">Activate your free server-issued Discovery Pass. It lasts 30 days and lets you return to saved briefs on this device.</p>'+
        '<div class="info-card"><h3>What gets saved?</h3><p class="info-value">The server stores a random pass identifier as a cryptographic hash. Your selections remain in this browser until you choose to share an inquiry.</p></div>'+
        '<p class="notice">The anonymous pass does not verify your email identity or protect independently public apps. Your inquiry is sent to KELBRIC only after you submit it.</p>'+
        actions(true,"Activate free Discovery Pass","activate");
    } else if (state.step===6) {
      out='<p class="pass-marker">✓ SERVER-ISSUED DISCOVERY PASS</p><h2>Your '+escapeHTML(product.name)+' solution brief</h2><p class="lede">Save your brief or send a private inquiry to KELBRIC.</p>'+
        briefHTML(false)+
        '<form id="inquiry-form" class="info-card"><h3>Request a business discussion</h3>'+
        '<label class="form-label" for="inquiry-email">Your email address *</label><input class="form-input" id="inquiry-email" name="email" type="email" autocomplete="email" required maxlength="254" placeholder="you@example.com">'+
        '<label class="form-label" for="inquiry-message">More about your project (optional)</label><textarea class="form-input" name="message" id="inquiry-message" rows="3" maxlength="2000" placeholder="What are you planning?"></textarea>'+
        '<label class="checkline"><input type="checkbox" name="consent" required> I agree to share these details with KELBRIC so the team can respond to my inquiry. *</label>'+
        '<label class="checkline"><input type="checkbox" name="marketing"> I also want occasional KELBRIC product updates (optional).</label>'+
        '<input type="text" name="website" class="trap" aria-hidden="true" tabindex="-1" autocomplete="off">'+
        '<button type="submit" class="btn btn-primary">Submit private inquiry <span class="arrow" aria-hidden="true">→</span></button>'+
        '<p class="fineprint">KELBRIC saves submitted inquiries in its private database. Submitted email addresses are not identity-verified.</p></form>'+
        '<div class="actions">'+action("Email instead","email",false)+action("Download brief","download",false)+action("Copy brief","copy",false)+'</div>'+
        '<div class="actions">'+action("Edit answers","edit",false)+action("Explore another product","showroom",false)+action("Delete my pass and shared data","delete-pass",false)+'</div>';
    } else if (state.step==="explore") {
      out='<p class="section-kicker">PRODUCT EXPLORER</p><h2>Inside '+escapeHTML(product.name)+'</h2><p class="lede">'+escapeHTML(product.summary)+'</p>'+
        '<div class="info-card"><p class="info-label">Verified development status</p><p class="info-value">'+escapeHTML(product.evidence)+'</p></div>'+
        '<p class="fineprint">The showroom can only provide direct access to publicly released projects. Unreleased or private source code remains restricted.</p>'+
        '<div class="actions">'+(product.repo?'<a class="btn btn-primary" href="'+escapeHTML(product.repo)+'" target="_blank" rel="noopener noreferrer">View public repository <span class="arrow" aria-hidden="true">↗</span></a>':action("Ask about availability","product-email",true))+action("← Choose another route","restart",false)+'</div>';
    } else if (state.step==="collab") {
      out='<p class="section-kicker">COLLABORATE WITH KELBRIC</p><h2>Start a conversation.</h2><p class="lede">Tell us what you are working on and why '+escapeHTML(product.name)+' caught your attention.</p>'+
        '<div class="info-card"><p class="info-label">Selected product</p><p class="info-value">'+escapeHTML(product.name)+'</p><p class="fineprint">No message is sent automatically. Your email application opens with a draft you can edit.</p></div>'+
        '<div class="actions">'+action("Write to KELBRIC","product-email",true)+action("← Choose another route","restart",false)+'</div>';
    }
    stage.innerHTML=out+'<div class="toast" id="discovery-notice" role="status" aria-live="polite">'+escapeHTML(notice)+'</div>';
    notice="";
  }
  function navigate(next) {
    state.step=next;
    render();
    if (window.scrollY>0) window.scrollTo({top:0,behavior:"instant"});
    stage.focus({preventScroll:true});
  }
  function emailDraft() {
    var subject="KELBRIC | "+product.name+" discovery inquiry";
    var body=(state.step===6 && state.profile && state.need && state.timeline)?briefText():"Hello KELBRIC,\n\nI would like to discuss "+product.name+".\n\nMy business or project:\nMy primary need:\nPreferred timeline:\n\nThank you.";
    window.location.href="mailto:kelbrictech@gmail.com?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(body);
  }
  async function copyBrief() {
    var value=briefText();
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(value);
      setNotice("Brief copied. Nothing has been submitted.");
    } catch(e) {
      setNotice("Clipboard unavailable. Use Download brief instead.");
    }
  }
  function downloadBrief() {
    var blob=new Blob([briefText()],{type:"text/plain;charset=utf-8"});
    var url=URL.createObjectURL(blob),link=document.createElement("a");
    link.href=url;link.download="KELBRIC-"+appId.toUpperCase()+"-discovery-brief.txt";
    document.body.appendChild(link);link.click();link.remove();
    window.setTimeout(function(){URL.revokeObjectURL(url);},1000);
    setNotice("Brief downloaded to your device.");
  }
  function setNotice(value) {
    notice=value;
    var el=document.getElementById("discovery-notice");
    if (el)el.textContent=value;
  }
  function choose(value) {
    if (state.step===0) {
      if (["business","explore","collaborate"].indexOf(value)<0)return;
      state.route=value;
    } else if (state.step===1 && getItem(product.audience,value)) state.profile=value;
    else if (state.step===2 && getItem(product.needs,value)) state.need=value;
    else if (state.step===3 && getItem(TIMELINES,value)) state.timeline=value;
    else return;
    render();
  }
  function doAction(id) {
    if(id==="showroom"){window.location.href="discovery.html?app=showroom";return;}
    if(id==="restart"){navigate(0);return;}
    if(id==="back"){if(typeof state.step==="number" && state.step>0)navigate(state.step-1);return;}
    if(id==="resume"){resume();return;}
    if(id==="delete-pass"){
      if(!window.confirm("Delete this Discovery Pass and any inquiries associated with it? This cannot be undone."))return;
      var t=token();
      if(!t){setNotice("There is no active server pass.");return;}
      api("/v1/passes/me",{method:"DELETE",headers:{Authorization:"Bearer "+t}})
        .then(function(){localStorage.removeItem(TOKEN_KEY);localStorage.removeItem(STORAGE_KEY);state.profile=null;state.need=null;state.timeline=null;state.route=null;navigate(0);setNotice("Pass and associated server data deleted.");})
        .catch(function(e){setNotice(e.message||"Could not delete this pass.");});
      return;
    }
    if(id==="edit"){navigate(1);return;}
    if(id==="continue"){
      if(state.step===0){if(!state.route){setNotice("Select an option to continue.");return;}
        navigate(state.route==="business"?1:state.route==="explore"?"explore":"collab");return;}
      if(state.step===1&&!state.profile || state.step===2&&!state.need || state.step===3&&!state.timeline){setNotice("Please make a selection.");return;}
      if(state.step>=1 && state.step<=4)navigate(state.step+1);return;
    }
    if(id==="activate"){activate();return;}
    if(id==="email"||id==="product-email"){emailDraft();return;}
    if(id==="copy"){copyBrief();return;}
    if(id==="download"){downloadBrief();return;}
  }
  stage.addEventListener("submit",async function(event){
    if(event.target.id!=="inquiry-form")return;
    event.preventDefault();
    var form=event.target,btn=form.querySelector('button[type="submit"]'),t=token();
    if(!t){setNotice("Activate your Discovery Pass first.");return;}
    btn.disabled=true;
    try{
      var payload={
        app_id:appId,profile:state.profile,need:state.need,timeline:state.timeline,
        email:form.elements.email.value.trim(),message:form.elements.message.value.trim(),
        consent:form.elements.consent.checked,marketing_opt_in:form.elements.marketing.checked,
        website:form.elements.website.value
      };
      var result=await api("/v1/inquiries",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+t},body:JSON.stringify(payload)});
      form.replaceWith(document.createElement("p"));
      setNotice("Inquiry received (reference "+result.id+"). KELBRIC can review it privately.");
      api("/v1/events",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+t},body:JSON.stringify({app_id:appId,event_type:"inquiry"})}).catch(function(){});
    }catch(e){setNotice(e.message||"Submission failed. You can email KELBRIC instead.");}
    finally{btn.disabled=false;}
  });
  stage.addEventListener("click",function(event){
    var el=event.target.closest("[data-choice],[data-action]");
    if(!el||!stage.contains(el))return;
    if(el.hasAttribute("data-choice"))choose(el.getAttribute("data-choice"));
    else doAction(el.getAttribute("data-action"));
  });
  updateProduct();
  render();
})();