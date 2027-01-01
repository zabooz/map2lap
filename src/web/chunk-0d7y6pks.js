import{Gi as n}from"./chunk-cxsvd4x1.js";import{ek as u}from"./chunk-m1gdefec.js";import{Tm as s}from"./chunk-mp9xyrzy.js";var i=s(u(),1);function f(r,o,t,e="error"){n.post({id:r,title:o,message:t,tone:e,onDismiss:()=>n.remove(r)})}function m(r,o,t){i.useEffect(()=>{if(t)f(r,o,t);return()=>n.remove(r)},[r,o,t])}
export{f as p,m as q};
