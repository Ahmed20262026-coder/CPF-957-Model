// Synthetic identifiers for isolated tests. Never submit them to live services.
export function checkProof(p,qty=1,option=p.options?.[0]) {
 if(p.proofKind==='hose')return p.id+' | '+p.hoseInches+' in | QA-V1 | QA-C2 | IMG-001'
 if(p.proofKind==='flare')return '45 | QA-DUAL-68 | QA-ENG-12'
 if(p.proofKind==='bulk')return qty+' | QA-ENG-22'
 if(p.proofKind==='gauge')return option.mpn+' | '+(option.mpn==='9768610'?'dry':'filled')+' | QA-ID-20'
 if(p.proofKind==='record')return (p.marking||'QA-PLATE-33')+' | QA-ID-27'
 return 'QA-PLATE-008'
}
