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
      repo:null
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
      repo:null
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
      repo:null
    }
  };
  var TIMELINES = [
    ["urgent","As soon as possible","An immediate operational need"],
    ["soon","Within 3 months","Evaluating solutions"],
    ["research","Just researching","Exploring possibilities"]
  ];
  const API="https://br-snowy-recipe-a1zg9qyq-kelbricapi.compute.c-1.ap-southeast-1.aws.neon.tech";
  const params=new URLSearchParams(location.search);
  let id=(params.get("app")||"showroom").toLowerCase();
  if(!Object.prototype.hasOwnProperty.call(CATALOG,id))id="showroom";
  const app=CATALOG[id]||null;
  const el=document.getElementById("discovery-stage");
  const INTENTS=[["business","I have a business need","Request a conversation with our Business Development team"],["explore","I am exploring","View the public overview"],["collaborate","I want to collaborate","Discuss a partnership"]],TIMES=[["urgent","As soon as possible","Immediate operational priority"],["soon","Within 3 months","Considering a solution"],["research","Just researching","Exploring possibilities"]];
  const state={step:0,intent:null,profile:null,need:null,timeline:null,reference:null};
  const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let notice="";
  const action=(label,id,primary=true)=>'<button class="btn '+(primary?'btn-primary':'btn-secondary')+'" data-action="'+esc(id)+'" type="button">'+esc(label)+(primary?' <span class="arrow" aria-hidden="true">→</span>':'')+'</button>';
  const nav=(label,back=true)=>'<div class="actions">'+(back?action("← Back","back",false):"")+action(label,"continue")+'</div>';
  const opts=(list,val)=>'<div class="option-list">'+list.map(x=>'<button class="option" type="button" data-choice="'+esc(x[0])+'" aria-pressed="'+(x[0]===val)+'"><span class="option-content"><strong>'+esc(x[1])+'</strong><small>'+esc(x[2])+'</small></span><span class="marker" aria-hidden="true"></span></button>').join("")+'</div>';
  const item=(list,k)=>list.find(x=>x[0]===k);
  const brief=()=>'<div class="info-card"><div class="brief-grid"><div><p class="info-label">Business context</p><p class="info-value">'+esc(item(app.audience,state.profile)?.[1])+'</p></div><div><p class="info-label">Priority</p><p class="info-value">'+esc(item(app.needs,state.need)?.[1])+'</p></div><div><p class="info-label">Timing</p><p class="info-value">'+esc(item(TIMES,state.timeline)?.[1])+'</p></div><div><p class="info-label">Development status</p><p class="info-value">'+esc(app.status)+'</p></div></div></div>';
  function message(t){notice=t;const node=document.getElementById("discovery-notice");if(node)node.textContent=t;}
  function move(step){state.step=step;draw();if(window.scrollY>0)window.scrollTo({top:0,behavior:"instant"});el.focus({preventScroll:true});}
  function draw(){
    document.getElementById("progress-fill").style.width=(app?Math.round((Math.min(state.step,6)+1)*100/7):100)+"%";
    document.getElementById("step-count").textContent=app?String(Math.min(state.step+1,7)).padStart(2,"0")+" / 07":"PRODUCTS";
    if(!app){
      el.innerHTML='<p class="section-kicker">PRIVATE SHOWROOM</p><h2>Discover our applications</h2><p class="lede">Explore a product and request a guided walkthrough with our team.</p><div class="gallery">'+Object.entries(CATALOG).map(([key,p])=>'<a href="discovery.html?app='+key+'"><strong>'+esc(p.name)+'</strong><small>'+esc(p.tagline)+'</small></a>').join("")+'</div>';
      return;
    }
    let h="";
    if(state.step===0)h='<p class="section-kicker">KELBRIC PRIVATE SHOWROOM</p><h2>Welcome to '+esc(app.name)+'</h2><p class="lede">'+esc(app.summary)+'</p>'+opts(INTENTS,state.intent)+nav("Continue",false);
    else if(state.step===1)h='<p class="section-kicker">STEP 1 — YOUR BUSINESS</p><h2>'+esc(app.audienceLabel)+'</h2>'+opts(app.audience,state.profile)+nav("Continue");
    else if(state.step===2)h='<p class="section-kicker">STEP 2 — YOUR PRIORITY</p><h2>'+esc(app.needLabel)+'</h2>'+opts(app.needs,state.need)+nav("Continue");
    else if(state.step===3)h='<p class="section-kicker">STEP 3 — TIMING</p><h2>When would you like to explore a solution?</h2>'+opts(TIMES,state.timeline)+nav("Review request");
    else if(state.step===4)h='<p class="section-kicker">YOUR WALKTHROUGH BRIEF</p><h2>A starting point for our conversation.</h2>'+brief()+'<p class="notice">Our team will assess this request. No application access or implementation commitment is implied.</p>'+nav("Request a walkthrough");
    else if(state.step===5)h='<p class="section-kicker">STEP 4 — GET IN TOUCH</p><h2>Request a private walkthrough.</h2><p class="lede">A Business Development Manager will reach out before any private evaluation pass is considered.</p>'+brief()+
      '<form id="walkthrough-form" class="info-card">'+
      '<label class="form-label" for="visitor-email">Email address *</label><input class="form-input" id="visitor-email" name="email" type="email" required autocomplete="email" maxlength="254" placeholder="name@company.com">'+
      '<label class="form-label" for="visitor-business">Business or organization (optional)</label><input class="form-input" id="visitor-business" name="business_name" maxlength="120">'+
      '<label class="form-label" for="visitor-notes">Briefly describe the project (optional)</label><textarea class="form-input" id="visitor-notes" name="notes" rows="3" maxlength="1500"></textarea>'+
      '<label class="checkline"><input type="checkbox" name="consent" required> I agree to KELBRIC using this information to respond to my walkthrough request. *</label>'+
      '<label class="checkline"><input type="checkbox" name="marketing"> I would also like occasional product updates (optional).</label>'+
      '<input type="text" name="website" class="trap" autocomplete="off" tabindex="-1" aria-hidden="true">'+
      '<div class="actions"><button class="btn btn-primary" type="submit">Submit request <span class="arrow" aria-hidden="true">→</span></button>'+action("← Back","back",false)+'</div>'+
      '<p class="fineprint">Your request is reviewed by a person. Access is granted only after manager approval and a completed walkthrough.</p></form>';
    else if(state.step===6)h='<p class="section-kicker">REQUEST RECEIVED</p><h2>We will review your inquiry.</h2><p class="lede">Our Business Development team may contact you to plan a virtual walkthrough. Private access has not been issued.</p><div class="info-card"><p class="info-label">Reference number</p><p class="info-value" style="overflow-wrap:anywhere">'+esc(state.reference)+'</p><div class="actions">'+action("Copy reference","copy-reference",false)+'</div></div><a class="btn btn-primary" href="./#products">Back to showroom →</a>';
    else if(state.step===7)h='<p class="section-kicker">PUBLIC PRODUCT OVERVIEW</p><h2>'+esc(app.name)+'</h2><p class="lede">'+esc(app.summary)+'</p><div class="info-card"><p class="info-label">Verified product information</p><p class="info-value">'+esc(app.evidence)+'</p></div><p class="notice">Private source code, detailed design specifications and restricted demonstrations are not available through this public page.</p><div class="actions">'+action("Request a walkthrough","start-request")+action("Back","back",false)+'</div>';
    el.innerHTML=h+'<p id="discovery-notice" class="toast" role="status" aria-live="polite">'+esc(notice)+'</p>';notice="";
  }
  el.addEventListener("click",async e=>{
    const t=e.target.closest("[data-choice],[data-action]");if(!t||!el.contains(t))return;
    if(t.hasAttribute("data-choice")){
      const val=t.getAttribute("data-choice");
      if(state.step===0&&INTENTS.some(x=>x[0]===val))state.intent=val;
      else if(state.step===1&&app.audience.some(x=>x[0]===val))state.profile=val;
      else if(state.step===2&&app.needs.some(x=>x[0]===val))state.need=val;
      else if(state.step===3&&TIMES.some(x=>x[0]===val))state.timeline=val;
      draw();return;
    }
    const act=t.getAttribute("data-action");
    if(act==="copy-reference"){
      if(!state.reference)return;
      try{
        if(!navigator.clipboard||!navigator.clipboard.writeText)throw new Error("Clipboard unavailable");
        await navigator.clipboard.writeText(state.reference);
        message("Reference copied to clipboard.");
      }catch(error){message("Copy unavailable. Select the reference above to copy it manually.");}
      return;
    }
    if(act==="back"){move(state.step===7?0:Math.max(0,state.step-1));return;}
    if(act==="start-request"){state.intent="business";move(1);return;}
    if(act!=="continue")return;
    if(state.step===0){if(!state.intent){message("Choose an option.");return;}move(state.intent==="explore"?7:1);return;}
    if(state.step===1&&!state.profile||state.step===2&&!state.need||state.step===3&&!state.timeline){message("Choose an option.");return;}
    if(state.step>=1&&state.step<=4)move(state.step+1);
  });
  el.addEventListener("submit",async e=>{
    if(e.target.id!=="walkthrough-form")return;
    e.preventDefault();const form=e.target,btn=form.querySelector('[type="submit"]');
    if(!form.reportValidity())return;
    btn.disabled=true;
    try{
      const b={app_id:id,profile:state.profile,need:state.need,timeline:state.timeline,email:form.elements.email.value.trim(),business_name:form.elements.business_name.value.trim(),notes:form.elements.notes.value.trim(),consent:form.elements.consent.checked,marketing_opt_in:form.elements.marketing.checked,website:form.elements.website.value};
      const r=await fetch(API+"/v2/prospects",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)});
      const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.error||"Unable to send your request");
      state.reference=data.reference;move(6);
    }catch(err){message(err.message||"Unable to send your request.");}
    finally{btn.disabled=false;}
  });
  if(app){
    document.title=app.name+" — KELBRIC Private Showroom";
    document.getElementById("product-name").textContent=app.name;
    document.getElementById("product-tagline").textContent=app.tagline;
    document.getElementById("product-status").textContent=app.status;
    document.getElementById("product-image").src=app.image;
  }else{
    document.getElementById("product-name").textContent="THE SHOWROOM";
    document.getElementById("product-tagline").textContent="Your introduction to KELBRIC";
    document.getElementById("product-status").textContent="By invitation";
    document.getElementById("product-image").src="production-assets/hero-architecture.webp";
  }
  draw();
})();