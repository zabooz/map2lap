import{Fi as n}from"./chunk-ypefvxdc.js";import{dk as u}from"./chunk-zq9wjmsr.js";import{Sm as s}from"./chunk-d37eddtj.js";var i=s(u(),1);function f(r,o,t,e="error"){n.post({id:r,title:o,message:t,tone:e,onDismiss:()=>n.remove(r)})}function m(r,o,t){i.useEffect(()=>{if(t)f(r,o,t);return()=>n.remove(r)},[r,o,t])}
export{f as p,m as q};
