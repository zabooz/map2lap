import{ja as q}from"./chunk-e7rqq49w.js";import{tb as B}from"./chunk-w6y4hkyb.js";import{ee as z}from"./chunk-qnp1y426.js";var w=z(B(),1);function C(h,k,j,x="error"){q.post({id:h,title:k,message:j,tone:x,onDismiss:()=>q.remove(h)})}function F(h,k,j){w.useEffect(()=>{if(j)C(h,k,j);return()=>q.remove(h)},[h,k,j])}
export{C as a,F as b};
