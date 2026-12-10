import{C as n}from"./chunk-d1f101pk.js";import{Ja as u}from"./chunk-948q2tfh.js";import{jd as s}from"./chunk-ptwsxzr9.js";var i=s(u(),1);function f(r,o,t,e="error"){n.post({id:r,title:o,message:t,tone:e,onDismiss:()=>n.remove(r)})}function m(r,o,t){i.useEffect(()=>{if(t)f(r,o,t);return()=>n.remove(r)},[r,o,t])}
export{f as a,m as b};
