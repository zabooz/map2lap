async function p(k,j){try{return await(await fetch(k,{signal:j})).json()}catch{return null}}async function q(k,j){try{return await(await fetch(k,{method:"POST",headers:{"Content-Type":"application/json"},body:j===void 0?void 0:JSON.stringify(j)})).json()}catch(m){return{error:String(m)}}}
export{p as lb,q as mb};
