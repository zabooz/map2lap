import{ha as q}from"./chunk-hf3jy3f3.js";import{ob as B}from"./chunk-maqftcn1.js";import{$d as z}from"./chunk-2dj2efc9.js";var w=z(B(),1);function C(h,k,j,x="error"){q.post({id:h,title:k,message:j,tone:x,onDismiss:()=>q.remove(h)})}function F(h,k,j){w.useEffect(()=>{if(j)C(h,k,j);return()=>q.remove(h)},[h,k,j])}
export{C as a,F as b};
