var TZ="187",FY={LEFT:0,MIDDLE:1,RIGHT:2,ROTATE:0,DOLLY:1,PAN:2},DY={ROTATE:0,PAN:1,DOLLY_PAN:2,DOLLY_ROTATE:3},SZ=0,IQ=1,jZ=2;var H7=1,yZ=2,v8=3,f8=0,lJ=1,N9=2,K8=0,Y7=1,AQ=2,_Q=3,PQ=4,vZ=5;var h8=100,fZ=101,hZ=102,bZ=103,xZ=104,gZ=200,pZ=201,mZ=202,lZ=203,dZ=204,uZ=205,cZ=206,nZ=207,sZ=208,iZ=209,oZ=210,aZ=211,rZ=212,tZ=213,eZ=214,JK=0,QK=1,$K=2,CQ=3,WK=4,ZK=5,KK=6,HK=7,YK=0,XK=1,UK=2,E9=0,wQ=1,TQ=2,SQ=3,jQ=4,yQ=5,vQ=6,fQ=7;var X7=301,b8=302,Y6=303,X6=304,GK=1000,U6=1001,NK=1002,g9=1003,EK=1004;var U7=1005;var rJ=1006,G6=1007;var p9=1008;var K9=1009,qK=1010,FK=1011,G7=1012,hQ=1013,m9=1014,_9=1015,q9=1016,bQ=1017,xQ=1018,H8=1020,DK=35902,OK=35899,RK=1021,MK=1022,P9=1023,x8=1026,l9=1027,kK=1028,gQ=1029,Y8=1030,pQ=1031;var mQ=1033,N6=33776,E6=33777,q6=33778,F6=33779,lQ=35840,dQ=35841,uQ=35842,cQ=35843,nQ=36196,sQ=37492,iQ=37496,oQ=37488,aQ=37489,D6=37490,rQ=37491,tQ=37808,eQ=37809,J$=37810,Q$=37811,$$=37812,W$=37813,Z$=37814,K$=37815,H$=37816,Y$=37817,X$=37818,U$=37819,G$=37820,N$=37821,E$=36492,q$=36494,F$=36495,D$=36283,O$=36284,O6=36285,R$=36286;var OY=2300,RY=2301;var MY=0,kY=1,LY=2;var M$=0,LK=1,X8="",VK="srgb",k$="srgb-linear",L$="linear",EJ="srgb";var BK=512,zK=513,IK=514,V$=515,AK=516,_K=517,B$=518,z$=519;var VY=35048;var I$="300 es",A$=2000,BY=2001;function zY(J){for(let Q=J.length-1;Q>=0;--Q)if(J[Q]>=65535)return!0;return!1}function IY(J){return ArrayBuffer.isView(J)&&!(J instanceof DataView)}function S8(J){return document.createElementNS("http://www.w3.org/1999/xhtml",J)}function PK(){let J=S8("canvas");return J.style.display="block",J}var SW={},j8=null;function $7(...J){let Q="THREE."+J.shift();if(j8)j8("log",Q,...J);else console.log(Q,...J)}function CK(J){let Q=J[0];if(typeof Q==="string"&&Q.startsWith("TSL:")){let $=J[1];if($&&$.isStackTrace)J[0]+=" "+$.getLocation();else J[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return J}function w0(...J){J=CK(J);let Q="THREE."+J.shift();if(j8)j8("warn",Q,...J);else{let $=J[0];if($&&$.isStackTrace)console.warn($.getError(Q));else console.warn(Q,...J)}}function p0(...J){J=CK(J);let Q="THREE."+J.shift();if(j8)j8("error",Q,...J);else{let $=J[0];if($&&$.isStackTrace)console.error($.getError(Q));else console.error(Q,...J)}}function $8(...J){let Q=J.join(" ");if(Q in SW)return;SW[Q]=!0,w0(...J)}function wK(J,Q,$){return new Promise(function(W,Z){function K(){switch(J.clientWaitSync(Q,J.SYNC_FLUSH_COMMANDS_BIT,0)){case J.WAIT_FAILED:Z();break;case J.TIMEOUT_EXPIRED:setTimeout(K,$);break;default:W()}}setTimeout(K,$)})}var TK={[0]:0,[2]:6,[4]:4,[3]:5,[1]:1,[6]:2,[7]:7,[5]:3};class F9{addEventListener(J,Q){if(this._listeners===void 0)this._listeners={};let $=this._listeners;if($[J]===void 0)$[J]=[];if($[J].indexOf(Q)===-1)$[J].push(Q)}hasEventListener(J,Q){let $=this._listeners;if($===void 0)return!1;return $[J]!==void 0&&$[J].indexOf(Q)!==-1}removeEventListener(J,Q){let $=this._listeners;if($===void 0)return;let W=$[J];if(W!==void 0){let Z=W.indexOf(Q);if(Z!==-1)W.splice(Z,1)}}dispatchEvent(J){let Q=this._listeners;if(Q===void 0)return;let $=Q[J.type];if($!==void 0){J.target=this;let W=$.slice(0);for(let Z=0,K=W.length;Z<K;Z++)W[Z].call(this,J);J.target=null}}}var jJ=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],jW=1234567,t8=Math.PI/180,W8=180/Math.PI;function H9(){let J=Math.random()*4294967295|0,Q=Math.random()*4294967295|0,$=Math.random()*4294967295|0,W=Math.random()*4294967295|0;return(jJ[J&255]+jJ[J>>8&255]+jJ[J>>16&255]+jJ[J>>24&255]+"-"+jJ[Q&255]+jJ[Q>>8&255]+"-"+jJ[Q>>16&15|64]+jJ[Q>>24&255]+"-"+jJ[$&63|128]+jJ[$>>8&255]+"-"+jJ[$>>16&255]+jJ[$>>24&255]+jJ[W&255]+jJ[W>>8&255]+jJ[W>>16&255]+jJ[W>>24&255]).toLowerCase()}function m0(J,Q,$){return Math.max(Q,Math.min($,J))}function _$(J,Q){return(J%Q+Q)%Q}function AY(J,Q,$,W,Z){return W+(J-Q)*(Z-W)/($-Q)}function _Y(J,Q,$){if(J!==Q)return($-J)/(Q-J);else return 0}function e8(J,Q,$){return(1-$)*J+$*Q}function PY(J,Q,$,W){return e8(J,Q,1-Math.exp(-$*W))}function CY(J,Q=1){return Q-Math.abs(_$(J,Q*2)-Q)}function wY(J,Q,$){if(J<=Q)return 0;if(J>=$)return 1;return J=(J-Q)/($-Q),J*J*(3-2*J)}function TY(J,Q,$){if(J<=Q)return 0;if(J>=$)return 1;return J=(J-Q)/($-Q),J*J*J*(J*(J*6-15)+10)}function SY(J,Q){return J+Math.floor(Math.random()*(Q-J+1))}function jY(J,Q){return J+Math.random()*(Q-J)}function yY(J){return J*(0.5-Math.random())}function vY(J){if(J!==void 0)jW=J;let Q=jW+=1831565813;return Q=Math.imul(Q^Q>>>15,Q|1),Q^=Q+Math.imul(Q^Q>>>7,Q|61),((Q^Q>>>14)>>>0)/4294967296}function fY(J){return J*t8}function hY(J){return J*W8}function bY(J){return J>0&&Number.isInteger(J)&&2**Math.round(Math.log2(J))===J}function xY(J){return Math.pow(2,Math.ceil(Math.log(J)/Math.LN2))}function P$(J){return Math.pow(2,Math.floor(Math.log(J)/Math.LN2))}function gY(J,Q,$,W,Z){let{cos:K,sin:H}=Math,Y=K($/2),X=H($/2),U=K((Q+W)/2),G=H((Q+W)/2),E=K((Q-W)/2),N=H((Q-W)/2),q=K((W-Q)/2),R=H((W-Q)/2);switch(Z){case"XYX":J.set(Y*G,X*E,X*N,Y*U);break;case"YZY":J.set(X*N,Y*G,X*E,Y*U);break;case"ZXZ":J.set(X*E,X*N,Y*G,Y*U);break;case"XZX":J.set(Y*G,X*R,X*q,Y*U);break;case"YXY":J.set(X*q,Y*G,X*R,Y*U);break;case"ZYZ":J.set(X*R,X*q,Y*G,Y*U);break;default:w0("MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+Z)}}function R6(J){switch(J.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function C$(J,Q){if(Q.constructor===Float32Array)return J;let $=R6(Q);if($===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(J/$,-1)}function w$(J,Q){if(Q.constructor===Float32Array)return J;let $=R6(Q);if($===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(J*$)}var pY={DEG2RAD:t8,RAD2DEG:W8,generateUUID:H9,clamp:m0,euclideanModulo:_$,mapLinear:AY,inverseLerp:_Y,lerp:e8,damp:PY,pingpong:CY,smoothstep:wY,smootherstep:TY,randInt:SY,randFloat:jY,randFloatSpread:yY,seededRandom:vY,degToRad:fY,radToDeg:hY,isPowerOfTwo:bY,ceilPowerOfTwo:xY,floorPowerOfTwo:P$,setQuaternionFromProperEuler:gY,normalize:w$,denormalize:C$};class X0{static{this.prototype.isVector2=!0}constructor(J=0,Q=0){this.x=J,this.y=Q}get width(){return this.x}set width(J){this.x=J}get height(){return this.y}set height(J){this.y=J}set(J,Q){return this.x=J,this.y=Q,this}setScalar(J){return this.x=J,this.y=J,this}setX(J){return this.x=J,this}setY(J){return this.y=J,this}setComponent(J,Q){switch(J){case 0:this.x=Q;break;case 1:this.y=Q;break;default:throw new Error("THREE.Vector2: index is out of range: "+J)}return this}getComponent(J){switch(J){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+J)}}clone(){return new this.constructor(this.x,this.y)}copy(J){return this.x=J.x,this.y=J.y,this}add(J){return this.x+=J.x,this.y+=J.y,this}addScalar(J){return this.x+=J,this.y+=J,this}addVectors(J,Q){return this.x=J.x+Q.x,this.y=J.y+Q.y,this}addScaledVector(J,Q){return this.x+=J.x*Q,this.y+=J.y*Q,this}sub(J){return this.x-=J.x,this.y-=J.y,this}subScalar(J){return this.x-=J,this.y-=J,this}subVectors(J,Q){return this.x=J.x-Q.x,this.y=J.y-Q.y,this}multiply(J){return this.x*=J.x,this.y*=J.y,this}multiplyScalar(J){return this.x*=J,this.y*=J,this}divide(J){return this.x/=J.x,this.y/=J.y,this}divideScalar(J){return this.multiplyScalar(1/J)}applyMatrix3(J){let Q=this.x,$=this.y,W=J.elements;return this.x=W[0]*Q+W[3]*$+W[6],this.y=W[1]*Q+W[4]*$+W[7],this}min(J){return this.x=Math.min(this.x,J.x),this.y=Math.min(this.y,J.y),this}max(J){return this.x=Math.max(this.x,J.x),this.y=Math.max(this.y,J.y),this}clamp(J,Q){return this.x=m0(this.x,J.x,Q.x),this.y=m0(this.y,J.y,Q.y),this}clampScalar(J,Q){return this.x=m0(this.x,J,Q),this.y=m0(this.y,J,Q),this}clampLength(J,Q){let $=this.length();return this.divideScalar($||1).multiplyScalar(m0($,J,Q))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(J){return this.x*J.x+this.y*J.y}cross(J){return this.x*J.y-this.y*J.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(J){let Q=Math.sqrt(this.lengthSq()*J.lengthSq());if(Q===0)return Math.PI/2;let $=this.dot(J)/Q;return Math.acos(m0($,-1,1))}distanceTo(J){return Math.sqrt(this.distanceToSquared(J))}distanceToSquared(J){let Q=this.x-J.x,$=this.y-J.y;return Q*Q+$*$}manhattanDistanceTo(J){return Math.abs(this.x-J.x)+Math.abs(this.y-J.y)}setLength(J){return this.normalize().multiplyScalar(J)}lerp(J,Q){return this.x+=(J.x-this.x)*Q,this.y+=(J.y-this.y)*Q,this}lerpVectors(J,Q,$){return this.x=J.x+(Q.x-J.x)*$,this.y=J.y+(Q.y-J.y)*$,this}equals(J){return J.x===this.x&&J.y===this.y}fromArray(J,Q=0){return this.x=J[Q],this.y=J[Q+1],this}toArray(J=[],Q=0){return J[Q]=this.x,J[Q+1]=this.y,J}fromBufferAttribute(J,Q){return this.x=J.getX(Q),this.y=J.getY(Q),this}rotateAround(J,Q){let $=Math.cos(Q),W=Math.sin(Q),Z=this.x-J.x,K=this.y-J.y;return this.x=Z*$-K*W+J.x,this.y=Z*W+K*$+J.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}}class C9{constructor(J=0,Q=0,$=0,W=1){this.isQuaternion=!0,this._x=J,this._y=Q,this._z=$,this._w=W}static slerpFlat(J,Q,$,W,Z,K,H){let Y=$[W+0],X=$[W+1],U=$[W+2],G=$[W+3],E=Z[K+0],N=Z[K+1],q=Z[K+2],R=Z[K+3];if(G!==R||Y!==E||X!==N||U!==q){let V=Y*E+X*N+U*q+G*R;if(V<0)E=-E,N=-N,q=-q,R=-R,V=-V;let F=1-H;if(V<0.9995){let D=Math.acos(V),I=Math.sin(D);F=Math.sin(F*D)/I,H=Math.sin(H*D)/I,Y=Y*F+E*H,X=X*F+N*H,U=U*F+q*H,G=G*F+R*H}else{Y=Y*F+E*H,X=X*F+N*H,U=U*F+q*H,G=G*F+R*H;let D=1/Math.sqrt(Y*Y+X*X+U*U+G*G);Y*=D,X*=D,U*=D,G*=D}}J[Q]=Y,J[Q+1]=X,J[Q+2]=U,J[Q+3]=G}static multiplyQuaternionsFlat(J,Q,$,W,Z,K){let H=$[W],Y=$[W+1],X=$[W+2],U=$[W+3],G=Z[K],E=Z[K+1],N=Z[K+2],q=Z[K+3];return J[Q]=H*q+U*G+Y*N-X*E,J[Q+1]=Y*q+U*E+X*G-H*N,J[Q+2]=X*q+U*N+H*E-Y*G,J[Q+3]=U*q-H*G-Y*E-X*N,J}get x(){return this._x}set x(J){this._x=J,this._onChangeCallback()}get y(){return this._y}set y(J){this._y=J,this._onChangeCallback()}get z(){return this._z}set z(J){this._z=J,this._onChangeCallback()}get w(){return this._w}set w(J){this._w=J,this._onChangeCallback()}set(J,Q,$,W){return this._x=J,this._y=Q,this._z=$,this._w=W,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(J){return this._x=J.x,this._y=J.y,this._z=J.z,this._w=J.w,this._onChangeCallback(),this}setFromEuler(J,Q=!0){let{_x:$,_y:W,_z:Z,_order:K}=J,H=Math.cos,Y=Math.sin,X=H($/2),U=H(W/2),G=H(Z/2),E=Y($/2),N=Y(W/2),q=Y(Z/2);switch(K){case"XYZ":this._x=E*U*G+X*N*q,this._y=X*N*G-E*U*q,this._z=X*U*q+E*N*G,this._w=X*U*G-E*N*q;break;case"YXZ":this._x=E*U*G+X*N*q,this._y=X*N*G-E*U*q,this._z=X*U*q-E*N*G,this._w=X*U*G+E*N*q;break;case"ZXY":this._x=E*U*G-X*N*q,this._y=X*N*G+E*U*q,this._z=X*U*q+E*N*G,this._w=X*U*G-E*N*q;break;case"ZYX":this._x=E*U*G-X*N*q,this._y=X*N*G+E*U*q,this._z=X*U*q-E*N*G,this._w=X*U*G+E*N*q;break;case"YZX":this._x=E*U*G+X*N*q,this._y=X*N*G+E*U*q,this._z=X*U*q-E*N*G,this._w=X*U*G-E*N*q;break;case"XZY":this._x=E*U*G-X*N*q,this._y=X*N*G-E*U*q,this._z=X*U*q+E*N*G,this._w=X*U*G+E*N*q;break;default:w0("Quaternion: .setFromEuler() encountered an unknown order: "+K)}if(Q===!0)this._onChangeCallback();return this}setFromAxisAngle(J,Q){let $=Q/2,W=Math.sin($);return this._x=J.x*W,this._y=J.y*W,this._z=J.z*W,this._w=Math.cos($),this._onChangeCallback(),this}setFromRotationMatrix(J){let Q=J.elements,$=Q[0],W=Q[4],Z=Q[8],K=Q[1],H=Q[5],Y=Q[9],X=Q[2],U=Q[6],G=Q[10],E=$+H+G;if(E>0){let N=0.5/Math.sqrt(E+1);this._w=0.25/N,this._x=(U-Y)*N,this._y=(Z-X)*N,this._z=(K-W)*N}else if($>H&&$>G){let N=2*Math.sqrt(1+$-H-G);this._w=(U-Y)/N,this._x=0.25*N,this._y=(W+K)/N,this._z=(Z+X)/N}else if(H>G){let N=2*Math.sqrt(1+H-$-G);this._w=(Z-X)/N,this._x=(W+K)/N,this._y=0.25*N,this._z=(Y+U)/N}else{let N=2*Math.sqrt(1+G-$-H);this._w=(K-W)/N,this._x=(Z+X)/N,this._y=(Y+U)/N,this._z=0.25*N}return this._onChangeCallback(),this}setFromUnitVectors(J,Q){let $=J.dot(Q)+1;if($<0.00000001)if($=0,Math.abs(J.x)>Math.abs(J.z))this._x=-J.y,this._y=J.x,this._z=0,this._w=$;else this._x=0,this._y=-J.z,this._z=J.y,this._w=$;else this._x=J.y*Q.z-J.z*Q.y,this._y=J.z*Q.x-J.x*Q.z,this._z=J.x*Q.y-J.y*Q.x,this._w=$;return this.normalize()}angleTo(J){return 2*Math.acos(Math.abs(m0(this.dot(J),-1,1)))}rotateTowards(J,Q){let $=this.angleTo(J);if($===0)return this;let W=Math.min(1,Q/$);return this.slerp(J,W),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(J){return this._x*J._x+this._y*J._y+this._z*J._z+this._w*J._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let J=this.length();if(J===0)this._x=0,this._y=0,this._z=0,this._w=1;else J=1/J,this._x=this._x*J,this._y=this._y*J,this._z=this._z*J,this._w=this._w*J;return this._onChangeCallback(),this}multiply(J){return this.multiplyQuaternions(this,J)}premultiply(J){return this.multiplyQuaternions(J,this)}multiplyQuaternions(J,Q){let{_x:$,_y:W,_z:Z,_w:K}=J,H=Q._x,Y=Q._y,X=Q._z,U=Q._w;return this._x=$*U+K*H+W*X-Z*Y,this._y=W*U+K*Y+Z*H-$*X,this._z=Z*U+K*X+$*Y-W*H,this._w=K*U-$*H-W*Y-Z*X,this._onChangeCallback(),this}slerp(J,Q){let{_x:$,_y:W,_z:Z,_w:K}=J,H=this.dot(J);if(H<0)$=-$,W=-W,Z=-Z,K=-K,H=-H;let Y=1-Q;if(H<0.9995){let X=Math.acos(H),U=Math.sin(X);Y=Math.sin(Y*X)/U,Q=Math.sin(Q*X)/U,this._x=this._x*Y+$*Q,this._y=this._y*Y+W*Q,this._z=this._z*Y+Z*Q,this._w=this._w*Y+K*Q,this._onChangeCallback()}else this._x=this._x*Y+$*Q,this._y=this._y*Y+W*Q,this._z=this._z*Y+Z*Q,this._w=this._w*Y+K*Q,this.normalize();return this}slerpQuaternions(J,Q,$){return this.copy(J).slerp(Q,$)}random(){let J=2*Math.PI*Math.random(),Q=2*Math.PI*Math.random(),$=Math.random(),W=Math.sqrt(1-$),Z=Math.sqrt($);return this.set(W*Math.sin(J),W*Math.cos(J),Z*Math.sin(Q),Z*Math.cos(Q))}equals(J){return J._x===this._x&&J._y===this._y&&J._z===this._z&&J._w===this._w}fromArray(J,Q=0){return this._x=J[Q],this._y=J[Q+1],this._z=J[Q+2],this._w=J[Q+3],this._onChangeCallback(),this}toArray(J=[],Q=0){return J[Q]=this._x,J[Q+1]=this._y,J[Q+2]=this._z,J[Q+3]=this._w,J}fromBufferAttribute(J,Q){return this._x=J.getX(Q),this._y=J.getY(Q),this._z=J.getZ(Q),this._w=J.getW(Q),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(J){return this._onChangeCallback=J,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}}class v{static{this.prototype.isVector3=!0}constructor(J=0,Q=0,$=0){this.x=J,this.y=Q,this.z=$}set(J,Q,$){if($===void 0)$=this.z;return this.x=J,this.y=Q,this.z=$,this}setScalar(J){return this.x=J,this.y=J,this.z=J,this}setX(J){return this.x=J,this}setY(J){return this.y=J,this}setZ(J){return this.z=J,this}setComponent(J,Q){switch(J){case 0:this.x=Q;break;case 1:this.y=Q;break;case 2:this.z=Q;break;default:throw new Error("THREE.Vector3: index is out of range: "+J)}return this}getComponent(J){switch(J){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+J)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(J){return this.x=J.x,this.y=J.y,this.z=J.z,this}add(J){return this.x+=J.x,this.y+=J.y,this.z+=J.z,this}addScalar(J){return this.x+=J,this.y+=J,this.z+=J,this}addVectors(J,Q){return this.x=J.x+Q.x,this.y=J.y+Q.y,this.z=J.z+Q.z,this}addScaledVector(J,Q){return this.x+=J.x*Q,this.y+=J.y*Q,this.z+=J.z*Q,this}sub(J){return this.x-=J.x,this.y-=J.y,this.z-=J.z,this}subScalar(J){return this.x-=J,this.y-=J,this.z-=J,this}subVectors(J,Q){return this.x=J.x-Q.x,this.y=J.y-Q.y,this.z=J.z-Q.z,this}multiply(J){return this.x*=J.x,this.y*=J.y,this.z*=J.z,this}multiplyScalar(J){return this.x*=J,this.y*=J,this.z*=J,this}multiplyVectors(J,Q){return this.x=J.x*Q.x,this.y=J.y*Q.y,this.z=J.z*Q.z,this}applyEuler(J){return this.applyQuaternion(yW.setFromEuler(J))}applyAxisAngle(J,Q){return this.applyQuaternion(yW.setFromAxisAngle(J,Q))}applyMatrix3(J){let Q=this.x,$=this.y,W=this.z,Z=J.elements;return this.x=Z[0]*Q+Z[3]*$+Z[6]*W,this.y=Z[1]*Q+Z[4]*$+Z[7]*W,this.z=Z[2]*Q+Z[5]*$+Z[8]*W,this}applyNormalMatrix(J){return this.applyMatrix3(J).normalize()}applyMatrix4(J){let Q=this.x,$=this.y,W=this.z,Z=J.elements,K=1/(Z[3]*Q+Z[7]*$+Z[11]*W+Z[15]);return this.x=(Z[0]*Q+Z[4]*$+Z[8]*W+Z[12])*K,this.y=(Z[1]*Q+Z[5]*$+Z[9]*W+Z[13])*K,this.z=(Z[2]*Q+Z[6]*$+Z[10]*W+Z[14])*K,this}applyQuaternion(J){let Q=this.x,$=this.y,W=this.z,Z=J.x,K=J.y,H=J.z,Y=J.w,X=2*(K*W-H*$),U=2*(H*Q-Z*W),G=2*(Z*$-K*Q);return this.x=Q+Y*X+K*G-H*U,this.y=$+Y*U+H*X-Z*G,this.z=W+Y*G+Z*U-K*X,this}project(J){return this.applyMatrix4(J.matrixWorldInverse).applyMatrix4(J.projectionMatrix)}unproject(J){return this.applyMatrix4(J.projectionMatrixInverse).applyMatrix4(J.matrixWorld)}transformDirection(J){let Q=this.x,$=this.y,W=this.z,Z=J.elements;return this.x=Z[0]*Q+Z[4]*$+Z[8]*W,this.y=Z[1]*Q+Z[5]*$+Z[9]*W,this.z=Z[2]*Q+Z[6]*$+Z[10]*W,this.normalize()}divide(J){return this.x/=J.x,this.y/=J.y,this.z/=J.z,this}divideScalar(J){return this.multiplyScalar(1/J)}min(J){return this.x=Math.min(this.x,J.x),this.y=Math.min(this.y,J.y),this.z=Math.min(this.z,J.z),this}max(J){return this.x=Math.max(this.x,J.x),this.y=Math.max(this.y,J.y),this.z=Math.max(this.z,J.z),this}clamp(J,Q){return this.x=m0(this.x,J.x,Q.x),this.y=m0(this.y,J.y,Q.y),this.z=m0(this.z,J.z,Q.z),this}clampScalar(J,Q){return this.x=m0(this.x,J,Q),this.y=m0(this.y,J,Q),this.z=m0(this.z,J,Q),this}clampLength(J,Q){let $=this.length();return this.divideScalar($||1).multiplyScalar(m0($,J,Q))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(J){return this.x*J.x+this.y*J.y+this.z*J.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(J){return this.normalize().multiplyScalar(J)}lerp(J,Q){return this.x+=(J.x-this.x)*Q,this.y+=(J.y-this.y)*Q,this.z+=(J.z-this.z)*Q,this}lerpVectors(J,Q,$){return this.x=J.x+(Q.x-J.x)*$,this.y=J.y+(Q.y-J.y)*$,this.z=J.z+(Q.z-J.z)*$,this}cross(J){return this.crossVectors(this,J)}crossVectors(J,Q){let{x:$,y:W,z:Z}=J,K=Q.x,H=Q.y,Y=Q.z;return this.x=W*Y-Z*H,this.y=Z*K-$*Y,this.z=$*H-W*K,this}projectOnVector(J){let Q=J.lengthSq();if(Q===0)return this.set(0,0,0);let $=J.dot(this)/Q;return this.copy(J).multiplyScalar($)}projectOnPlane(J){return l6.copy(this).projectOnVector(J),this.sub(l6)}reflect(J){return this.sub(l6.copy(J).multiplyScalar(2*this.dot(J)))}angleTo(J){let Q=Math.sqrt(this.lengthSq()*J.lengthSq());if(Q===0)return Math.PI/2;let $=this.dot(J)/Q;return Math.acos(m0($,-1,1))}distanceTo(J){return Math.sqrt(this.distanceToSquared(J))}distanceToSquared(J){let Q=this.x-J.x,$=this.y-J.y,W=this.z-J.z;return Q*Q+$*$+W*W}manhattanDistanceTo(J){return Math.abs(this.x-J.x)+Math.abs(this.y-J.y)+Math.abs(this.z-J.z)}setFromSpherical(J){return this.setFromSphericalCoords(J.radius,J.phi,J.theta)}setFromSphericalCoords(J,Q,$){let W=Math.sin(Q)*J;return this.x=W*Math.sin($),this.y=Math.cos(Q)*J,this.z=W*Math.cos($),this}setFromCylindrical(J){return this.setFromCylindricalCoords(J.radius,J.theta,J.y)}setFromCylindricalCoords(J,Q,$){return this.x=J*Math.sin(Q),this.y=$,this.z=J*Math.cos(Q),this}setFromMatrixPosition(J){let Q=J.elements;return this.x=Q[12],this.y=Q[13],this.z=Q[14],this}setFromMatrixScale(J){let Q=this.setFromMatrixColumn(J,0).length(),$=this.setFromMatrixColumn(J,1).length(),W=this.setFromMatrixColumn(J,2).length();return this.x=Q,this.y=$,this.z=W,this}setFromMatrixColumn(J,Q){return this.fromArray(J.elements,Q*4)}setFromMatrix3Column(J,Q){return this.fromArray(J.elements,Q*3)}setFromEuler(J){return this.x=J._x,this.y=J._y,this.z=J._z,this}setFromColor(J){return this.x=J.r,this.y=J.g,this.z=J.b,this}equals(J){return J.x===this.x&&J.y===this.y&&J.z===this.z}fromArray(J,Q=0){return this.x=J[Q],this.y=J[Q+1],this.z=J[Q+2],this}toArray(J=[],Q=0){return J[Q]=this.x,J[Q+1]=this.y,J[Q+2]=this.z,J}fromBufferAttribute(J,Q){return this.x=J.getX(Q),this.y=J.getY(Q),this.z=J.getZ(Q),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let J=Math.random()*Math.PI*2,Q=Math.random()*2-1,$=Math.sqrt(1-Q*Q);return this.x=$*Math.cos(J),this.y=Q,this.z=$*Math.sin(J),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}}var l6=new v,yW=new C9;class d0{static{this.prototype.isMatrix3=!0}constructor(J,Q,$,W,Z,K,H,Y,X){if(this.elements=[1,0,0,0,1,0,0,0,1],J!==void 0)this.set(J,Q,$,W,Z,K,H,Y,X)}set(J,Q,$,W,Z,K,H,Y,X){let U=this.elements;return U[0]=J,U[1]=W,U[2]=H,U[3]=Q,U[4]=Z,U[5]=Y,U[6]=$,U[7]=K,U[8]=X,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(J){let Q=this.elements,$=J.elements;return Q[0]=$[0],Q[1]=$[1],Q[2]=$[2],Q[3]=$[3],Q[4]=$[4],Q[5]=$[5],Q[6]=$[6],Q[7]=$[7],Q[8]=$[8],this}extractBasis(J,Q,$){return J.setFromMatrix3Column(this,0),Q.setFromMatrix3Column(this,1),$.setFromMatrix3Column(this,2),this}setFromMatrix4(J){let Q=J.elements;return this.set(Q[0],Q[4],Q[8],Q[1],Q[5],Q[9],Q[2],Q[6],Q[10]),this}multiply(J){return this.multiplyMatrices(this,J)}premultiply(J){return this.multiplyMatrices(J,this)}multiplyMatrices(J,Q){let $=J.elements,W=Q.elements,Z=this.elements,K=$[0],H=$[3],Y=$[6],X=$[1],U=$[4],G=$[7],E=$[2],N=$[5],q=$[8],R=W[0],V=W[3],F=W[6],D=W[1],I=W[4],z=W[7],L=W[2],_=W[5],P=W[8];return Z[0]=K*R+H*D+Y*L,Z[3]=K*V+H*I+Y*_,Z[6]=K*F+H*z+Y*P,Z[1]=X*R+U*D+G*L,Z[4]=X*V+U*I+G*_,Z[7]=X*F+U*z+G*P,Z[2]=E*R+N*D+q*L,Z[5]=E*V+N*I+q*_,Z[8]=E*F+N*z+q*P,this}multiplyScalar(J){let Q=this.elements;return Q[0]*=J,Q[3]*=J,Q[6]*=J,Q[1]*=J,Q[4]*=J,Q[7]*=J,Q[2]*=J,Q[5]*=J,Q[8]*=J,this}determinant(){let J=this.elements,Q=J[0],$=J[1],W=J[2],Z=J[3],K=J[4],H=J[5],Y=J[6],X=J[7],U=J[8];return Q*K*U-Q*H*X-$*Z*U+$*H*Y+W*Z*X-W*K*Y}invert(){let J=this.elements,Q=J[0],$=J[1],W=J[2],Z=J[3],K=J[4],H=J[5],Y=J[6],X=J[7],U=J[8],G=U*K-H*X,E=H*Y-U*Z,N=X*Z-K*Y,q=Q*G+$*E+W*N;if(q===0)return this.set(0,0,0,0,0,0,0,0,0);let R=1/q;return J[0]=G*R,J[1]=(W*X-U*$)*R,J[2]=(H*$-W*K)*R,J[3]=E*R,J[4]=(U*Q-W*Y)*R,J[5]=(W*Z-H*Q)*R,J[6]=N*R,J[7]=($*Y-X*Q)*R,J[8]=(K*Q-$*Z)*R,this}transpose(){let J,Q=this.elements;return J=Q[1],Q[1]=Q[3],Q[3]=J,J=Q[2],Q[2]=Q[6],Q[6]=J,J=Q[5],Q[5]=Q[7],Q[7]=J,this}getNormalMatrix(J){return this.setFromMatrix4(J).invert().transpose()}transposeIntoArray(J){let Q=this.elements;return J[0]=Q[0],J[1]=Q[3],J[2]=Q[6],J[3]=Q[1],J[4]=Q[4],J[5]=Q[7],J[6]=Q[2],J[7]=Q[5],J[8]=Q[8],this}setUvTransform(J,Q,$,W,Z,K,H){let Y=Math.cos(Z),X=Math.sin(Z);return this.set($*Y,$*X,-$*(Y*K+X*H)+K+J,-W*X,W*Y,-W*(-X*K+Y*H)+H+Q,0,0,1),this}scale(J,Q){return $8("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(d6.makeScale(J,Q)),this}rotate(J){return $8("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(d6.makeRotation(-J)),this}translate(J,Q){return $8("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(d6.makeTranslation(J,Q)),this}makeTranslation(J,Q){if(J.isVector2)this.set(1,0,J.x,0,1,J.y,0,0,1);else this.set(1,0,J,0,1,Q,0,0,1);return this}makeRotation(J){let Q=Math.cos(J),$=Math.sin(J);return this.set(Q,-$,0,$,Q,0,0,0,1),this}makeScale(J,Q){return this.set(J,0,0,0,Q,0,0,0,1),this}equals(J){let Q=this.elements,$=J.elements;for(let W=0;W<9;W++)if(Q[W]!==$[W])return!1;return!0}fromArray(J,Q=0){for(let $=0;$<9;$++)this.elements[$]=J[$+Q];return this}toArray(J=[],Q=0){let $=this.elements;return J[Q]=$[0],J[Q+1]=$[1],J[Q+2]=$[2],J[Q+3]=$[3],J[Q+4]=$[4],J[Q+5]=$[5],J[Q+6]=$[6],J[Q+7]=$[7],J[Q+8]=$[8],J}clone(){return new this.constructor().fromArray(this.elements)}}var d6=new d0,vW=new d0().set(0.4123908,0.3575843,0.1804808,0.212639,0.7151687,0.0721923,0.0193308,0.1191948,0.9505322),fW=new d0().set(3.2409699,-1.5373832,-0.4986108,-0.9692436,1.8759675,0.0415551,0.0556301,-0.203977,1.0569715);function mY(){let J={enabled:!0,workingColorSpace:"srgb-linear",spaces:{},convert:function(Z,K,H){if(this.enabled===!1||K===H||!K||!H)return Z;if(this.spaces[K].transfer==="srgb")Z.r=A9(Z.r),Z.g=A9(Z.g),Z.b=A9(Z.b);if(this.spaces[K].primaries!==this.spaces[H].primaries)Z.applyMatrix3(this.spaces[K].toXYZ),Z.applyMatrix3(this.spaces[H].fromXYZ);if(this.spaces[H].transfer==="srgb")Z.r=T8(Z.r),Z.g=T8(Z.g),Z.b=T8(Z.b);return Z},workingToColorSpace:function(Z,K){return this.convert(Z,this.workingColorSpace,K)},colorSpaceToWorking:function(Z,K){return this.convert(Z,K,this.workingColorSpace)},getPrimaries:function(Z){return this.spaces[Z].primaries},getTransfer:function(Z){if(Z==="")return"linear";return this.spaces[Z].transfer},getToneMappingMode:function(Z){return this.spaces[Z].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(Z,K=this.workingColorSpace){return Z.fromArray(this.spaces[K].luminanceCoefficients)},define:function(Z){Object.assign(this.spaces,Z)},_getMatrix:function(Z,K,H){return Z.copy(this.spaces[H].fromXYZ).multiply(this.spaces[K].toXYZ)},_getDrawingBufferColorSpace:function(Z){return this.spaces[Z].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(Z=this.workingColorSpace){return this.spaces[Z].workingColorSpaceConfig.unpackColorSpace}},Q=[0.64,0.33,0.3,0.6,0.15,0.06],$=[0.2126,0.7152,0.0722],W=[0.3127,0.329];return J.define({["srgb-linear"]:{primaries:Q,whitePoint:W,transfer:"linear",toXYZ:vW,fromXYZ:fW,luminanceCoefficients:$,workingColorSpaceConfig:{unpackColorSpace:"srgb"},outputColorSpaceConfig:{drawingBufferColorSpace:"srgb"}},["srgb"]:{primaries:Q,whitePoint:W,transfer:"srgb",toXYZ:vW,fromXYZ:fW,luminanceCoefficients:$,outputColorSpaceConfig:{drawingBufferColorSpace:"srgb"}}}),J}var t0=mY();function A9(J){return J<0.04045?J*0.0773993808:Math.pow(J*0.9478672986+0.0521327014,2.4)}function T8(J){return J<0.0031308?J*12.92:1.055*Math.pow(J,0.41666)-0.055}var q8;class T${static getDataURL(J,Q="image/png"){if(/^data:/i.test(J.src))return J.src;if(typeof HTMLCanvasElement==="undefined")return J.src;let $;if(J instanceof HTMLCanvasElement)$=J;else{if(q8===void 0)q8=S8("canvas");q8.width=J.width,q8.height=J.height;let W=q8.getContext("2d");if(J instanceof ImageData)W.putImageData(J,0,0);else W.drawImage(J,0,0,J.width,J.height);$=q8}return $.toDataURL(Q)}static sRGBToLinear(J){if(typeof HTMLImageElement!=="undefined"&&J instanceof HTMLImageElement||typeof HTMLCanvasElement!=="undefined"&&J instanceof HTMLCanvasElement||typeof ImageBitmap!=="undefined"&&J instanceof ImageBitmap){let Q=S8("canvas");Q.width=J.width,Q.height=J.height;let $=Q.getContext("2d");$.drawImage(J,0,0,J.width,J.height);let W=$.getImageData(0,0,J.width,J.height),Z=W.data;for(let K=0;K<Z.length;K++)Z[K]=A9(Z[K]/255)*255;return $.putImageData(W,0,0),Q}else if(J.data){let Q=J.data.slice(0);for(let $=0;$<Q.length;$++)if(Q instanceof Uint8Array||Q instanceof Uint8ClampedArray)Q[$]=Math.floor(A9(Q[$]/255)*255);else Q[$]=A9(Q[$]);return{data:Q,width:J.width,height:J.height}}else return w0("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),J}}var lY=0;class N7{constructor(J=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:lY++}),this.uuid=H9(),this.data=J,this.dataReady=!0,this.version=0}getSize(J){let Q=this.data;if(typeof HTMLVideoElement!=="undefined"&&Q instanceof HTMLVideoElement)J.set(Q.videoWidth,Q.videoHeight,0);else if(typeof VideoFrame!=="undefined"&&Q instanceof VideoFrame)J.set(Q.displayWidth,Q.displayHeight,0);else if(Q!==null)J.set(Q.width||0,Q.height||0,Q.depth||0);else J.set(0,0,0);return J}set needsUpdate(J){if(J===!0)this.version++}toJSON(J){let Q=J===void 0||typeof J==="string";if(!Q&&J.images[this.uuid]!==void 0)return J.images[this.uuid];let $={uuid:this.uuid,url:""},W=this.data;if(W!==null){let Z;if(Array.isArray(W)){Z=[];for(let K=0,H=W.length;K<H;K++)if(W[K].isDataTexture)Z.push(u6(W[K].image));else Z.push(u6(W[K]))}else Z=u6(W);$.url=Z}if(!Q)J.images[this.uuid]=$;return $}}function u6(J){if(typeof HTMLImageElement!=="undefined"&&J instanceof HTMLImageElement||typeof HTMLCanvasElement!=="undefined"&&J instanceof HTMLCanvasElement||typeof ImageBitmap!=="undefined"&&J instanceof ImageBitmap)return T$.getDataURL(J);else if(J.data)return{data:Array.from(J.data),width:J.width,height:J.height,type:J.data.constructor.name};else return w0("Texture: Unable to serialize Texture."),{}}var dY=0,c6=new v;class BJ extends F9{constructor(J=BJ.DEFAULT_IMAGE,Q=BJ.DEFAULT_MAPPING,$=1001,W=1001,Z=1006,K=1008,H=1023,Y=1009,X=BJ.DEFAULT_ANISOTROPY,U=""){super();this.isTexture=!0,Object.defineProperty(this,"id",{value:dY++}),this.uuid=H9(),this.name="",this.source=new N7(J),this.mipmaps=[],this.mapping=Q,this.channel=0,this.wrapS=$,this.wrapT=W,this.magFilter=Z,this.minFilter=K,this.anisotropy=X,this.format=H,this.internalFormat=null,this.type=Y,this.offset=new X0(0,0),this.repeat=new X0(1,1),this.center=new X0(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new d0,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=U,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=J&&J.depth&&J.depth>1?!0:!1,this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(c6).x}get height(){return this.source.getSize(c6).y}get depth(){return this.source.getSize(c6).z}get image(){return this.source.data}set image(J){this.source.data=J}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(J,Q){this.updateRanges.push({start:J,count:Q})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(J){return this.name=J.name,this.source=J.source,this.mipmaps=J.mipmaps.slice(0),this.mapping=J.mapping,this.channel=J.channel,this.wrapS=J.wrapS,this.wrapT=J.wrapT,this.magFilter=J.magFilter,this.minFilter=J.minFilter,this.anisotropy=J.anisotropy,this.format=J.format,this.internalFormat=J.internalFormat,this.type=J.type,this.normalized=J.normalized,this.offset.copy(J.offset),this.repeat.copy(J.repeat),this.center.copy(J.center),this.rotation=J.rotation,this.matrixAutoUpdate=J.matrixAutoUpdate,this.matrix.copy(J.matrix),this.generateMipmaps=J.generateMipmaps,this.mipmapsAutoUpdate=J.mipmapsAutoUpdate,this.premultiplyAlpha=J.premultiplyAlpha,this.flipY=J.flipY,this.unpackAlignment=J.unpackAlignment,this.colorSpace=J.colorSpace,this.renderTarget=J.renderTarget,this.isRenderTargetTexture=J.isRenderTargetTexture,this.isPMREMTexture=J.isPMREMTexture,this.isArrayTexture=J.isArrayTexture,this.userData=JSON.parse(JSON.stringify(J.userData)),this.needsUpdate=!0,this}setValues(J){for(let Q in J){let $=J[Q];if($===void 0){w0(`Texture.setValues(): parameter '${Q}' has value of undefined.`);continue}let W=this[Q];if(W===void 0){w0(`Texture.setValues(): property '${Q}' does not exist.`);continue}if(W&&$&&(W.isVector2&&$.isVector2))W.copy($);else if(W&&$&&(W.isVector3&&$.isVector3))W.copy($);else if(W&&$&&(W.isMatrix3&&$.isMatrix3))W.copy($);else this[Q]=$}}toJSON(J){let Q=J===void 0||typeof J==="string";if(!Q&&J.textures[this.uuid]!==void 0)return J.textures[this.uuid];let $={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(J).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};if(Object.keys(this.userData).length>0)$.userData=this.userData;if(!Q)J.textures[this.uuid]=$;return $}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(J){if(this.mapping!==300)return J;if(J.applyMatrix3(this.matrix),J.x<0||J.x>1)switch(this.wrapS){case 1000:J.x=J.x-Math.floor(J.x);break;case 1001:J.x=J.x<0?0:1;break;case 1002:if(Math.abs(Math.floor(J.x)%2)===1)J.x=Math.ceil(J.x)-J.x;else J.x=J.x-Math.floor(J.x);break}if(J.y<0||J.y>1)switch(this.wrapT){case 1000:J.y=J.y-Math.floor(J.y);break;case 1001:J.y=J.y<0?0:1;break;case 1002:if(Math.abs(Math.floor(J.y)%2)===1)J.y=Math.ceil(J.y)-J.y;else J.y=J.y-Math.floor(J.y);break}if(this.flipY)J.y=1-J.y;return J}set needsUpdate(J){if(J===!0)this.version++,this.source.needsUpdate=!0}set needsPMREMUpdate(J){if(J===!0)this.pmremVersion++}}BJ.DEFAULT_IMAGE=null;BJ.DEFAULT_MAPPING=300;BJ.DEFAULT_ANISOTROPY=1;class GJ{static{this.prototype.isVector4=!0}constructor(J=0,Q=0,$=0,W=1){this.x=J,this.y=Q,this.z=$,this.w=W}get width(){return this.z}set width(J){this.z=J}get height(){return this.w}set height(J){this.w=J}set(J,Q,$,W){return this.x=J,this.y=Q,this.z=$,this.w=W,this}setScalar(J){return this.x=J,this.y=J,this.z=J,this.w=J,this}setX(J){return this.x=J,this}setY(J){return this.y=J,this}setZ(J){return this.z=J,this}setW(J){return this.w=J,this}setComponent(J,Q){switch(J){case 0:this.x=Q;break;case 1:this.y=Q;break;case 2:this.z=Q;break;case 3:this.w=Q;break;default:throw new Error("THREE.Vector4: index is out of range: "+J)}return this}getComponent(J){switch(J){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+J)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(J){return this.x=J.x,this.y=J.y,this.z=J.z,this.w=J.w!==void 0?J.w:1,this}add(J){return this.x+=J.x,this.y+=J.y,this.z+=J.z,this.w+=J.w,this}addScalar(J){return this.x+=J,this.y+=J,this.z+=J,this.w+=J,this}addVectors(J,Q){return this.x=J.x+Q.x,this.y=J.y+Q.y,this.z=J.z+Q.z,this.w=J.w+Q.w,this}addScaledVector(J,Q){return this.x+=J.x*Q,this.y+=J.y*Q,this.z+=J.z*Q,this.w+=J.w*Q,this}sub(J){return this.x-=J.x,this.y-=J.y,this.z-=J.z,this.w-=J.w,this}subScalar(J){return this.x-=J,this.y-=J,this.z-=J,this.w-=J,this}subVectors(J,Q){return this.x=J.x-Q.x,this.y=J.y-Q.y,this.z=J.z-Q.z,this.w=J.w-Q.w,this}multiply(J){return this.x*=J.x,this.y*=J.y,this.z*=J.z,this.w*=J.w,this}multiplyScalar(J){return this.x*=J,this.y*=J,this.z*=J,this.w*=J,this}applyMatrix4(J){let Q=this.x,$=this.y,W=this.z,Z=this.w,K=J.elements;return this.x=K[0]*Q+K[4]*$+K[8]*W+K[12]*Z,this.y=K[1]*Q+K[5]*$+K[9]*W+K[13]*Z,this.z=K[2]*Q+K[6]*$+K[10]*W+K[14]*Z,this.w=K[3]*Q+K[7]*$+K[11]*W+K[15]*Z,this}divide(J){return this.x/=J.x,this.y/=J.y,this.z/=J.z,this.w/=J.w,this}divideScalar(J){return this.multiplyScalar(1/J)}setAxisAngleFromQuaternion(J){this.w=2*Math.acos(J.w);let Q=Math.sqrt(1-J.w*J.w);if(Q<0.0001)this.x=1,this.y=0,this.z=0;else this.x=J.x/Q,this.y=J.y/Q,this.z=J.z/Q;return this}setAxisAngleFromRotationMatrix(J){let Q,$,W,Z,K=0.01,H=0.1,Y=J.elements,X=Y[0],U=Y[4],G=Y[8],E=Y[1],N=Y[5],q=Y[9],R=Y[2],V=Y[6],F=Y[10];if(Math.abs(U-E)<0.01&&Math.abs(G-R)<0.01&&Math.abs(q-V)<0.01){if(Math.abs(U+E)<0.1&&Math.abs(G+R)<0.1&&Math.abs(q+V)<0.1&&Math.abs(X+N+F-3)<0.1)return this.set(1,0,0,0),this;Q=Math.PI;let I=(X+1)/2,z=(N+1)/2,L=(F+1)/2,_=(U+E)/4,P=(G+R)/4,O=(q+V)/4;if(I>z&&I>L)if(I<0.01)$=0,W=0.707106781,Z=0.707106781;else $=Math.sqrt(I),W=_/$,Z=P/$;else if(z>L)if(z<0.01)$=0.707106781,W=0,Z=0.707106781;else W=Math.sqrt(z),$=_/W,Z=O/W;else if(L<0.01)$=0.707106781,W=0.707106781,Z=0;else Z=Math.sqrt(L),$=P/Z,W=O/Z;return this.set($,W,Z,Q),this}let D=Math.sqrt((V-q)*(V-q)+(G-R)*(G-R)+(E-U)*(E-U));if(Math.abs(D)<0.001)D=1;return this.x=(V-q)/D,this.y=(G-R)/D,this.z=(E-U)/D,this.w=Math.acos((X+N+F-1)/2),this}setFromMatrixPosition(J){let Q=J.elements;return this.x=Q[12],this.y=Q[13],this.z=Q[14],this.w=Q[15],this}min(J){return this.x=Math.min(this.x,J.x),this.y=Math.min(this.y,J.y),this.z=Math.min(this.z,J.z),this.w=Math.min(this.w,J.w),this}max(J){return this.x=Math.max(this.x,J.x),this.y=Math.max(this.y,J.y),this.z=Math.max(this.z,J.z),this.w=Math.max(this.w,J.w),this}clamp(J,Q){return this.x=m0(this.x,J.x,Q.x),this.y=m0(this.y,J.y,Q.y),this.z=m0(this.z,J.z,Q.z),this.w=m0(this.w,J.w,Q.w),this}clampScalar(J,Q){return this.x=m0(this.x,J,Q),this.y=m0(this.y,J,Q),this.z=m0(this.z,J,Q),this.w=m0(this.w,J,Q),this}clampLength(J,Q){let $=this.length();return this.divideScalar($||1).multiplyScalar(m0($,J,Q))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(J){return this.x*J.x+this.y*J.y+this.z*J.z+this.w*J.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(J){return this.normalize().multiplyScalar(J)}lerp(J,Q){return this.x+=(J.x-this.x)*Q,this.y+=(J.y-this.y)*Q,this.z+=(J.z-this.z)*Q,this.w+=(J.w-this.w)*Q,this}lerpVectors(J,Q,$){return this.x=J.x+(Q.x-J.x)*$,this.y=J.y+(Q.y-J.y)*$,this.z=J.z+(Q.z-J.z)*$,this.w=J.w+(Q.w-J.w)*$,this}equals(J){return J.x===this.x&&J.y===this.y&&J.z===this.z&&J.w===this.w}fromArray(J,Q=0){return this.x=J[Q],this.y=J[Q+1],this.z=J[Q+2],this.w=J[Q+3],this}toArray(J=[],Q=0){return J[Q]=this.x,J[Q+1]=this.y,J[Q+2]=this.z,J[Q+3]=this.w,J}fromBufferAttribute(J,Q){return this.x=J.getX(Q),this.y=J.getY(Q),this.z=J.getZ(Q),this.w=J.getW(Q),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}}class S$ extends F9{constructor(J=1,Q=1,$={}){super();$=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:1006,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},$),this.isRenderTarget=!0,this.width=J,this.height=Q,this.depth=$.depth,this.scissor=new GJ(0,0,J,Q),this.scissorTest=!1,this.viewport=new GJ(0,0,J,Q),this.textures=[];let W=$.count;for(let Z=0;Z<W;Z++)this.textures[Z]=new BJ({width:J,height:Q,depth:$.depth}),this.textures[Z].isRenderTargetTexture=!0,this.textures[Z].renderTarget=this;this._setTextureOptions($),this.depthBuffer=$.depthBuffer,this.stencilBuffer=$.stencilBuffer,this.resolveColorBuffer=$.resolveColorBuffer,this.resolveDepthBuffer=$.resolveDepthBuffer,this.resolveStencilBuffer=$.resolveStencilBuffer,this.storeMultisampledColorBuffer=$.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=$.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=$.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=$.depthTexture,this.samples=$.samples,this.multiview=$.multiview,this.useArrayDepthTexture=$.useArrayDepthTexture}_setTextureOptions(J={}){let Q={minFilter:1006,generateMipmaps:!1,flipY:!1,internalFormat:null};if(J.mapping!==void 0)Q.mapping=J.mapping;if(J.wrapS!==void 0)Q.wrapS=J.wrapS;if(J.wrapT!==void 0)Q.wrapT=J.wrapT;if(J.wrapR!==void 0)Q.wrapR=J.wrapR;if(J.magFilter!==void 0)Q.magFilter=J.magFilter;if(J.minFilter!==void 0)Q.minFilter=J.minFilter;if(J.format!==void 0)Q.format=J.format;if(J.type!==void 0)Q.type=J.type;if(J.anisotropy!==void 0)Q.anisotropy=J.anisotropy;if(J.colorSpace!==void 0)Q.colorSpace=J.colorSpace;if(J.flipY!==void 0)Q.flipY=J.flipY;if(J.generateMipmaps!==void 0)Q.generateMipmaps=J.generateMipmaps;if(J.mipmapsAutoUpdate!==void 0)Q.mipmapsAutoUpdate=J.mipmapsAutoUpdate;if(J.internalFormat!==void 0)Q.internalFormat=J.internalFormat;for(let $=0;$<this.textures.length;$++)this.textures[$].setValues(Q)}get texture(){return this.textures[0]}set texture(J){this.textures[0]=J}set depthTexture(J){if(this._depthTexture!==null&&this._depthTexture.renderTarget===this)this._depthTexture.renderTarget=null;if(J!==null&&J.renderTarget===null)J.renderTarget=this;this._depthTexture=J}get depthTexture(){return this._depthTexture}setSize(J,Q,$=1){if(this.width!==J||this.height!==Q||this.depth!==$){this.width=J,this.height=Q,this.depth=$;for(let W=0,Z=this.textures.length;W<Z;W++)if(this.textures[W].image.width=J,this.textures[W].image.height=Q,this.textures[W].image.depth=$,this.textures[W].isData3DTexture!==!0)this.textures[W].isArrayTexture=this.textures[W].image.depth>1;this.dispose()}this.viewport.set(0,0,J,Q),this.scissor.set(0,0,J,Q)}clone(){return new this.constructor().copy(this)}copy(J){this.width=J.width,this.height=J.height,this.depth=J.depth,this.scissor.copy(J.scissor),this.scissorTest=J.scissorTest,this.viewport.copy(J.viewport),this.textures.length=0;for(let Q=0,$=J.textures.length;Q<$;Q++){this.textures[Q]=J.textures[Q].clone(),this.textures[Q].isRenderTargetTexture=!0,this.textures[Q].renderTarget=this;let W=Object.assign({},J.textures[Q].image);this.textures[Q].source=new N7(W)}if(this.depthBuffer=J.depthBuffer,this.stencilBuffer=J.stencilBuffer,this.resolveColorBuffer=J.resolveColorBuffer,this.resolveDepthBuffer=J.resolveDepthBuffer,this.resolveStencilBuffer=J.resolveStencilBuffer,this.storeMultisampledColorBuffer=J.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=J.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=J.storeMultisampledStencilBuffer,J.depthTexture!==null)if(J.depthTexture.renderTarget===J){let Q=J.depthTexture.clone();Q.renderTarget=null,this.depthTexture=Q}else this.depthTexture=J.depthTexture;else this.depthTexture=null;return this.samples=J.samples,this.multiview=J.multiview,this.useArrayDepthTexture=J.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}}class tJ extends S${constructor(J=1,Q=1,$={}){super(J,Q,$);this.isWebGLRenderTarget=!0}}class M6 extends BJ{constructor(J=null,Q=1,$=1,W=1){super(null);this.isDataArrayTexture=!0,this.image={data:J,width:Q,height:$,depth:W},this.magFilter=1003,this.minFilter=1003,this.wrapR=1001,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(J){return super.copy(J),this.wrapR=J.wrapR,this}addLayerUpdate(J){this.layerUpdates.add(J)}clearLayerUpdates(){this.layerUpdates.clear()}}class j$ extends BJ{constructor(J=null,Q=1,$=1,W=1){super(null);this.isData3DTexture=!0,this.image={data:J,width:Q,height:$,depth:W},this.magFilter=1003,this.minFilter=1003,this.wrapR=1001,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(J){return super.copy(J),this.wrapR=J.wrapR,this}}class s0{static{this.prototype.isMatrix4=!0}constructor(J,Q,$,W,Z,K,H,Y,X,U,G,E,N,q,R,V){if(this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],J!==void 0)this.set(J,Q,$,W,Z,K,H,Y,X,U,G,E,N,q,R,V)}set(J,Q,$,W,Z,K,H,Y,X,U,G,E,N,q,R,V){let F=this.elements;return F[0]=J,F[4]=Q,F[8]=$,F[12]=W,F[1]=Z,F[5]=K,F[9]=H,F[13]=Y,F[2]=X,F[6]=U,F[10]=G,F[14]=E,F[3]=N,F[7]=q,F[11]=R,F[15]=V,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new s0().fromArray(this.elements)}copy(J){let Q=this.elements,$=J.elements;return Q[0]=$[0],Q[1]=$[1],Q[2]=$[2],Q[3]=$[3],Q[4]=$[4],Q[5]=$[5],Q[6]=$[6],Q[7]=$[7],Q[8]=$[8],Q[9]=$[9],Q[10]=$[10],Q[11]=$[11],Q[12]=$[12],Q[13]=$[13],Q[14]=$[14],Q[15]=$[15],this}copyPosition(J){let Q=this.elements,$=J.elements;return Q[12]=$[12],Q[13]=$[13],Q[14]=$[14],this}setFromMatrix3(J){let Q=J.elements;return this.set(Q[0],Q[3],Q[6],0,Q[1],Q[4],Q[7],0,Q[2],Q[5],Q[8],0,0,0,0,1),this}extractBasis(J,Q,$){if(this.determinantAffine()===0)return J.set(1,0,0),Q.set(0,1,0),$.set(0,0,1),this;return J.setFromMatrixColumn(this,0),Q.setFromMatrixColumn(this,1),$.setFromMatrixColumn(this,2),this}makeBasis(J,Q,$){return this.set(J.x,Q.x,$.x,0,J.y,Q.y,$.y,0,J.z,Q.z,$.z,0,0,0,0,1),this}extractRotation(J){if(J.determinantAffine()===0)return this.identity();let Q=this.elements,$=J.elements,W=1/F8.setFromMatrixColumn(J,0).length(),Z=1/F8.setFromMatrixColumn(J,1).length(),K=1/F8.setFromMatrixColumn(J,2).length();return Q[0]=$[0]*W,Q[1]=$[1]*W,Q[2]=$[2]*W,Q[3]=0,Q[4]=$[4]*Z,Q[5]=$[5]*Z,Q[6]=$[6]*Z,Q[7]=0,Q[8]=$[8]*K,Q[9]=$[9]*K,Q[10]=$[10]*K,Q[11]=0,Q[12]=0,Q[13]=0,Q[14]=0,Q[15]=1,this}makeRotationFromEuler(J){let Q=this.elements,$=J.x,W=J.y,Z=J.z,K=Math.cos($),H=Math.sin($),Y=Math.cos(W),X=Math.sin(W),U=Math.cos(Z),G=Math.sin(Z);if(J.order==="XYZ"){let E=K*U,N=K*G,q=H*U,R=H*G;Q[0]=Y*U,Q[4]=-Y*G,Q[8]=X,Q[1]=N+q*X,Q[5]=E-R*X,Q[9]=-H*Y,Q[2]=R-E*X,Q[6]=q+N*X,Q[10]=K*Y}else if(J.order==="YXZ"){let E=Y*U,N=Y*G,q=X*U,R=X*G;Q[0]=E+R*H,Q[4]=q*H-N,Q[8]=K*X,Q[1]=K*G,Q[5]=K*U,Q[9]=-H,Q[2]=N*H-q,Q[6]=R+E*H,Q[10]=K*Y}else if(J.order==="ZXY"){let E=Y*U,N=Y*G,q=X*U,R=X*G;Q[0]=E-R*H,Q[4]=-K*G,Q[8]=q+N*H,Q[1]=N+q*H,Q[5]=K*U,Q[9]=R-E*H,Q[2]=-K*X,Q[6]=H,Q[10]=K*Y}else if(J.order==="ZYX"){let E=K*U,N=K*G,q=H*U,R=H*G;Q[0]=Y*U,Q[4]=q*X-N,Q[8]=E*X+R,Q[1]=Y*G,Q[5]=R*X+E,Q[9]=N*X-q,Q[2]=-X,Q[6]=H*Y,Q[10]=K*Y}else if(J.order==="YZX"){let E=K*Y,N=K*X,q=H*Y,R=H*X;Q[0]=Y*U,Q[4]=R-E*G,Q[8]=q*G+N,Q[1]=G,Q[5]=K*U,Q[9]=-H*U,Q[2]=-X*U,Q[6]=N*G+q,Q[10]=E-R*G}else if(J.order==="XZY"){let E=K*Y,N=K*X,q=H*Y,R=H*X;Q[0]=Y*U,Q[4]=-G,Q[8]=X*U,Q[1]=E*G+R,Q[5]=K*U,Q[9]=N*G-q,Q[2]=q*G-N,Q[6]=H*U,Q[10]=R*G+E}return Q[3]=0,Q[7]=0,Q[11]=0,Q[12]=0,Q[13]=0,Q[14]=0,Q[15]=1,this}makeRotationFromQuaternion(J){return this.compose(uY,J,cY)}lookAt(J,Q,$){let W=this.elements;if(uJ.subVectors(J,Q),uJ.lengthSq()===0)uJ.z=1;if(uJ.normalize(),S9.crossVectors($,uJ),S9.lengthSq()===0){if(Math.abs($.z)===1)uJ.x+=0.0001;else uJ.z+=0.0001;uJ.normalize(),S9.crossVectors($,uJ)}return S9.normalize(),P7.crossVectors(uJ,S9),W[0]=S9.x,W[4]=P7.x,W[8]=uJ.x,W[1]=S9.y,W[5]=P7.y,W[9]=uJ.y,W[2]=S9.z,W[6]=P7.z,W[10]=uJ.z,this}multiply(J){return this.multiplyMatrices(this,J)}premultiply(J){return this.multiplyMatrices(J,this)}multiplyMatrices(J,Q){let $=J.elements,W=Q.elements,Z=this.elements,K=$[0],H=$[4],Y=$[8],X=$[12],U=$[1],G=$[5],E=$[9],N=$[13],q=$[2],R=$[6],V=$[10],F=$[14],D=$[3],I=$[7],z=$[11],L=$[15],_=W[0],P=W[4],O=W[8],B=W[12],w=W[1],f=W[5],S=W[9],p=W[13],r=W[2],C=W[6],c=W[10],n=W[14],x=W[3],Z0=W[7],d=W[11],a=W[15];return Z[0]=K*_+H*w+Y*r+X*x,Z[4]=K*P+H*f+Y*C+X*Z0,Z[8]=K*O+H*S+Y*c+X*d,Z[12]=K*B+H*p+Y*n+X*a,Z[1]=U*_+G*w+E*r+N*x,Z[5]=U*P+G*f+E*C+N*Z0,Z[9]=U*O+G*S+E*c+N*d,Z[13]=U*B+G*p+E*n+N*a,Z[2]=q*_+R*w+V*r+F*x,Z[6]=q*P+R*f+V*C+F*Z0,Z[10]=q*O+R*S+V*c+F*d,Z[14]=q*B+R*p+V*n+F*a,Z[3]=D*_+I*w+z*r+L*x,Z[7]=D*P+I*f+z*C+L*Z0,Z[11]=D*O+I*S+z*c+L*d,Z[15]=D*B+I*p+z*n+L*a,this}multiplyScalar(J){let Q=this.elements;return Q[0]*=J,Q[4]*=J,Q[8]*=J,Q[12]*=J,Q[1]*=J,Q[5]*=J,Q[9]*=J,Q[13]*=J,Q[2]*=J,Q[6]*=J,Q[10]*=J,Q[14]*=J,Q[3]*=J,Q[7]*=J,Q[11]*=J,Q[15]*=J,this}determinant(){let J=this.elements,Q=J[0],$=J[4],W=J[8],Z=J[12],K=J[1],H=J[5],Y=J[9],X=J[13],U=J[2],G=J[6],E=J[10],N=J[14],q=J[3],R=J[7],V=J[11],F=J[15],D=Y*N-X*E,I=H*N-X*G,z=H*E-Y*G,L=K*N-X*U,_=K*E-Y*U,P=K*G-H*U;return Q*(R*D-V*I+F*z)-$*(q*D-V*L+F*_)+W*(q*I-R*L+F*P)-Z*(q*z-R*_+V*P)}determinantAffine(){let J=this.elements,Q=J[0],$=J[4],W=J[8],Z=J[1],K=J[5],H=J[9],Y=J[2],X=J[6],U=J[10];return Q*(K*U-H*X)-$*(Z*U-H*Y)+W*(Z*X-K*Y)}transpose(){let J=this.elements,Q;return Q=J[1],J[1]=J[4],J[4]=Q,Q=J[2],J[2]=J[8],J[8]=Q,Q=J[6],J[6]=J[9],J[9]=Q,Q=J[3],J[3]=J[12],J[12]=Q,Q=J[7],J[7]=J[13],J[13]=Q,Q=J[11],J[11]=J[14],J[14]=Q,this}setPosition(J,Q,$){let W=this.elements;if(J.isVector3)W[12]=J.x,W[13]=J.y,W[14]=J.z;else W[12]=J,W[13]=Q,W[14]=$;return this}invert(){let J=this.elements,Q=J[0],$=J[1],W=J[2],Z=J[3],K=J[4],H=J[5],Y=J[6],X=J[7],U=J[8],G=J[9],E=J[10],N=J[11],q=J[12],R=J[13],V=J[14],F=J[15],D=Q*H-$*K,I=Q*Y-W*K,z=Q*X-Z*K,L=$*Y-W*H,_=$*X-Z*H,P=W*X-Z*Y,O=U*R-G*q,B=U*V-E*q,w=U*F-N*q,f=G*V-E*R,S=G*F-N*R,p=E*F-N*V,r=D*p-I*S+z*f+L*w-_*B+P*O;if(r===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let C=1/r;return J[0]=(H*p-Y*S+X*f)*C,J[1]=(W*S-$*p-Z*f)*C,J[2]=(R*P-V*_+F*L)*C,J[3]=(E*_-G*P-N*L)*C,J[4]=(Y*w-K*p-X*B)*C,J[5]=(Q*p-W*w+Z*B)*C,J[6]=(V*z-q*P-F*I)*C,J[7]=(U*P-E*z+N*I)*C,J[8]=(K*S-H*w+X*O)*C,J[9]=($*w-Q*S-Z*O)*C,J[10]=(q*_-R*z+F*D)*C,J[11]=(G*z-U*_-N*D)*C,J[12]=(H*B-K*f-Y*O)*C,J[13]=(Q*f-$*B+W*O)*C,J[14]=(R*I-q*L-V*D)*C,J[15]=(U*L-G*I+E*D)*C,this}scale(J){let Q=this.elements,$=J.x,W=J.y,Z=J.z;return Q[0]*=$,Q[4]*=W,Q[8]*=Z,Q[1]*=$,Q[5]*=W,Q[9]*=Z,Q[2]*=$,Q[6]*=W,Q[10]*=Z,Q[3]*=$,Q[7]*=W,Q[11]*=Z,this}getMaxScaleOnAxis(){let J=this.elements,Q=J[0]*J[0]+J[1]*J[1]+J[2]*J[2],$=J[4]*J[4]+J[5]*J[5]+J[6]*J[6],W=J[8]*J[8]+J[9]*J[9]+J[10]*J[10];return Math.sqrt(Math.max(Q,$,W))}makeTranslation(J,Q,$){if(J.isVector3)this.set(1,0,0,J.x,0,1,0,J.y,0,0,1,J.z,0,0,0,1);else this.set(1,0,0,J,0,1,0,Q,0,0,1,$,0,0,0,1);return this}makeRotationX(J){let Q=Math.cos(J),$=Math.sin(J);return this.set(1,0,0,0,0,Q,-$,0,0,$,Q,0,0,0,0,1),this}makeRotationY(J){let Q=Math.cos(J),$=Math.sin(J);return this.set(Q,0,$,0,0,1,0,0,-$,0,Q,0,0,0,0,1),this}makeRotationZ(J){let Q=Math.cos(J),$=Math.sin(J);return this.set(Q,-$,0,0,$,Q,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(J,Q){let $=Math.cos(Q),W=Math.sin(Q),Z=1-$,K=J.x,H=J.y,Y=J.z,X=Z*K,U=Z*H;return this.set(X*K+$,X*H-W*Y,X*Y+W*H,0,X*H+W*Y,U*H+$,U*Y-W*K,0,X*Y-W*H,U*Y+W*K,Z*Y*Y+$,0,0,0,0,1),this}makeScale(J,Q,$){return this.set(J,0,0,0,0,Q,0,0,0,0,$,0,0,0,0,1),this}makeShear(J,Q,$,W,Z,K){return this.set(1,$,Z,0,J,1,K,0,Q,W,1,0,0,0,0,1),this}compose(J,Q,$){let W=this.elements,Z=Q._x,K=Q._y,H=Q._z,Y=Q._w,X=Z+Z,U=K+K,G=H+H,E=Z*X,N=Z*U,q=Z*G,R=K*U,V=K*G,F=H*G,D=Y*X,I=Y*U,z=Y*G,L=$.x,_=$.y,P=$.z;return W[0]=(1-(R+F))*L,W[1]=(N+z)*L,W[2]=(q-I)*L,W[3]=0,W[4]=(N-z)*_,W[5]=(1-(E+F))*_,W[6]=(V+D)*_,W[7]=0,W[8]=(q+I)*P,W[9]=(V-D)*P,W[10]=(1-(E+R))*P,W[11]=0,W[12]=J.x,W[13]=J.y,W[14]=J.z,W[15]=1,this}decompose(J,Q,$){let W=this.elements;J.x=W[12],J.y=W[13],J.z=W[14];let Z=this.determinantAffine();if(Z===0)return $.set(1,1,1),Q.identity(),this;let K=F8.set(W[0],W[1],W[2]).length(),H=F8.set(W[4],W[5],W[6]).length(),Y=F8.set(W[8],W[9],W[10]).length();if(Z<0)K=-K;Q9.copy(this);let X=1/K,U=1/H,G=1/Y;return Q9.elements[0]*=X,Q9.elements[1]*=X,Q9.elements[2]*=X,Q9.elements[4]*=U,Q9.elements[5]*=U,Q9.elements[6]*=U,Q9.elements[8]*=G,Q9.elements[9]*=G,Q9.elements[10]*=G,Q.setFromRotationMatrix(Q9),$.x=K,$.y=H,$.z=Y,this}makePerspective(J,Q,$,W,Z,K,H=2000,Y=!1){let X=this.elements,U=2*Z/(Q-J),G=2*Z/($-W),E=(Q+J)/(Q-J),N=($+W)/($-W),q,R;if(Y)q=Z/(K-Z),R=K*Z/(K-Z);else if(H===2000)q=-(K+Z)/(K-Z),R=-2*K*Z/(K-Z);else if(H===2001)q=-K/(K-Z),R=-K*Z/(K-Z);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+H);return X[0]=U,X[4]=0,X[8]=E,X[12]=0,X[1]=0,X[5]=G,X[9]=N,X[13]=0,X[2]=0,X[6]=0,X[10]=q,X[14]=R,X[3]=0,X[7]=0,X[11]=-1,X[15]=0,this}makeOrthographic(J,Q,$,W,Z,K,H=2000,Y=!1){let X=this.elements,U=2/(Q-J),G=2/($-W),E=-(Q+J)/(Q-J),N=-($+W)/($-W),q,R;if(Y)q=1/(K-Z),R=K/(K-Z);else if(H===2000)q=-2/(K-Z),R=-(K+Z)/(K-Z);else if(H===2001)q=-1/(K-Z),R=-Z/(K-Z);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+H);return X[0]=U,X[4]=0,X[8]=0,X[12]=E,X[1]=0,X[5]=G,X[9]=0,X[13]=N,X[2]=0,X[6]=0,X[10]=q,X[14]=R,X[3]=0,X[7]=0,X[11]=0,X[15]=1,this}equals(J){let Q=this.elements,$=J.elements;for(let W=0;W<16;W++)if(Q[W]!==$[W])return!1;return!0}fromArray(J,Q=0){for(let $=0;$<16;$++)this.elements[$]=J[$+Q];return this}toArray(J=[],Q=0){let $=this.elements;return J[Q]=$[0],J[Q+1]=$[1],J[Q+2]=$[2],J[Q+3]=$[3],J[Q+4]=$[4],J[Q+5]=$[5],J[Q+6]=$[6],J[Q+7]=$[7],J[Q+8]=$[8],J[Q+9]=$[9],J[Q+10]=$[10],J[Q+11]=$[11],J[Q+12]=$[12],J[Q+13]=$[13],J[Q+14]=$[14],J[Q+15]=$[15],J}}var F8=new v,Q9=new s0,uY=new v(0,0,0),cY=new v(1,1,1),S9=new v,P7=new v,uJ=new v,hW=new s0,bW=new C9;class Z9{constructor(J=0,Q=0,$=0,W=Z9.DEFAULT_ORDER){this.isEuler=!0,this._x=J,this._y=Q,this._z=$,this._order=W}get x(){return this._x}set x(J){this._x=J,this._onChangeCallback()}get y(){return this._y}set y(J){this._y=J,this._onChangeCallback()}get z(){return this._z}set z(J){this._z=J,this._onChangeCallback()}get order(){return this._order}set order(J){this._order=J,this._onChangeCallback()}set(J,Q,$,W=this._order){return this._x=J,this._y=Q,this._z=$,this._order=W,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(J){return this._x=J._x,this._y=J._y,this._z=J._z,this._order=J._order,this._onChangeCallback(),this}setFromRotationMatrix(J,Q=this._order,$=!0){let W=J.elements,Z=W[0],K=W[4],H=W[8],Y=W[1],X=W[5],U=W[9],G=W[2],E=W[6],N=W[10];switch(Q){case"XYZ":if(this._y=Math.asin(m0(H,-1,1)),Math.abs(H)<0.9999999)this._x=Math.atan2(-U,N),this._z=Math.atan2(-K,Z);else this._x=Math.atan2(E,X),this._z=0;break;case"YXZ":if(this._x=Math.asin(-m0(U,-1,1)),Math.abs(U)<0.9999999)this._y=Math.atan2(H,N),this._z=Math.atan2(Y,X);else this._y=Math.atan2(-G,Z),this._z=0;break;case"ZXY":if(this._x=Math.asin(m0(E,-1,1)),Math.abs(E)<0.9999999)this._y=Math.atan2(-G,N),this._z=Math.atan2(-K,X);else this._y=0,this._z=Math.atan2(Y,Z);break;case"ZYX":if(this._y=Math.asin(-m0(G,-1,1)),Math.abs(G)<0.9999999)this._x=Math.atan2(E,N),this._z=Math.atan2(Y,Z);else this._x=0,this._z=Math.atan2(-K,X);break;case"YZX":if(this._z=Math.asin(m0(Y,-1,1)),Math.abs(Y)<0.9999999)this._x=Math.atan2(-U,X),this._y=Math.atan2(-G,Z);else this._x=0,this._y=Math.atan2(H,N);break;case"XZY":if(this._z=Math.asin(-m0(K,-1,1)),Math.abs(K)<0.9999999)this._x=Math.atan2(E,X),this._y=Math.atan2(H,Z);else this._x=Math.atan2(-U,N),this._y=0;break;default:w0("Euler: .setFromRotationMatrix() encountered an unknown order: "+Q)}if(this._order=Q,$===!0)this._onChangeCallback();return this}setFromQuaternion(J,Q,$){return hW.makeRotationFromQuaternion(J),this.setFromRotationMatrix(hW,Q,$)}setFromVector3(J,Q=this._order){return this.set(J.x,J.y,J.z,Q)}reorder(J){return bW.setFromEuler(this),this.setFromQuaternion(bW,J)}equals(J){return J._x===this._x&&J._y===this._y&&J._z===this._z&&J._order===this._order}fromArray(J){if(this._x=J[0],this._y=J[1],this._z=J[2],J[3]!==void 0)this._order=J[3];return this._onChangeCallback(),this}toArray(J=[],Q=0){return J[Q]=this._x,J[Q+1]=this._y,J[Q+2]=this._z,J[Q+3]=this._order,J}_onChange(J){return this._onChangeCallback=J,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}}Z9.DEFAULT_ORDER="XYZ";class E7{constructor(){this.mask=1}set(J){this.mask=(1<<J|0)>>>0}enable(J){this.mask|=1<<J|0}enableAll(){this.mask=-1}toggle(J){this.mask^=1<<J|0}disable(J){this.mask&=~(1<<J|0)}disableAll(){this.mask=0}test(J){return(this.mask&J.mask)!==0}isEnabled(J){return(this.mask&(1<<J|0))!==0}}var nY=0,xW=new v,D8=new C9,k9=new s0,C7=new v,l8=new v,sY=new v,iY=new C9,gW=new v(1,0,0),pW=new v(0,1,0),mW=new v(0,0,1),lW={type:"added"},oY={type:"removed"},O8={type:"childadded",child:null},n6={type:"childremoved",child:null};class OJ extends F9{constructor(){super();this.isObject3D=!0,Object.defineProperty(this,"id",{value:nY++}),this.uuid=H9(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=OJ.DEFAULT_UP.clone();let J=new v,Q=new Z9,$=new C9,W=new v(1,1,1);function Z(){$.setFromEuler(Q,!1)}function K(){Q.setFromQuaternion($,void 0,!1)}Q._onChange(Z),$._onChange(K),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:J},rotation:{configurable:!0,enumerable:!0,value:Q},quaternion:{configurable:!0,enumerable:!0,value:$},scale:{configurable:!0,enumerable:!0,value:W},modelViewMatrix:{value:new s0},normalMatrix:{value:new d0}}),this.matrix=new s0,this.matrixWorld=new s0,this.matrixAutoUpdate=OJ.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=OJ.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new E7,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(J){if(this.matrixAutoUpdate)this.updateMatrix();if(this.matrix.premultiply(J),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null)this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(J){return this.quaternion.premultiply(J),this}setRotationFromAxisAngle(J,Q){this.quaternion.setFromAxisAngle(J,Q)}setRotationFromEuler(J){this.quaternion.setFromEuler(J,!0)}setRotationFromMatrix(J){this.quaternion.setFromRotationMatrix(J)}setRotationFromQuaternion(J){this.quaternion.copy(J)}rotateOnAxis(J,Q){return D8.setFromAxisAngle(J,Q),this.quaternion.multiply(D8),this}rotateOnWorldAxis(J,Q){return D8.setFromAxisAngle(J,Q),this.quaternion.premultiply(D8),this}rotateX(J){return this.rotateOnAxis(gW,J)}rotateY(J){return this.rotateOnAxis(pW,J)}rotateZ(J){return this.rotateOnAxis(mW,J)}translateOnAxis(J,Q){return xW.copy(J).applyQuaternion(this.quaternion),this.position.add(xW.multiplyScalar(Q)),this}translateX(J){return this.translateOnAxis(gW,J)}translateY(J){return this.translateOnAxis(pW,J)}translateZ(J){return this.translateOnAxis(mW,J)}localToWorld(J){return this.updateWorldMatrix(!0,!1),J.applyMatrix4(this.matrixWorld)}worldToLocal(J){return this.updateWorldMatrix(!0,!1),J.applyMatrix4(k9.copy(this.matrixWorld).invert())}lookAt(J,Q,$){if(J.isVector3)C7.copy(J);else C7.set(J,Q,$);let W=this.parent;if(this.updateWorldMatrix(!0,!1),l8.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight)k9.lookAt(l8,C7,this.up);else k9.lookAt(C7,l8,this.up);if(this.quaternion.setFromRotationMatrix(k9),W)k9.extractRotation(W.matrixWorld),D8.setFromRotationMatrix(k9),this.quaternion.premultiply(D8.invert())}add(J){if(arguments.length>1){for(let Q=0;Q<arguments.length;Q++)this.add(arguments[Q]);return this}if(J===this)return p0("Object3D.add: object can't be added as a child of itself.",J),this;if(J&&J.isObject3D)J.removeFromParent(),J.parent=this,this.children.push(J),J.dispatchEvent(lW),O8.child=J,this.dispatchEvent(O8),O8.child=null;else p0("Object3D.add: object not an instance of THREE.Object3D.",J);return this}remove(J){if(arguments.length>1){for(let $=0;$<arguments.length;$++)this.remove(arguments[$]);return this}let Q=this.children.indexOf(J);if(Q!==-1)J.parent=null,this.children.splice(Q,1),J.dispatchEvent(oY),n6.child=J,this.dispatchEvent(n6),n6.child=null;return this}removeFromParent(){let J=this.parent;if(J!==null)J.remove(this);return this}clear(){return this.remove(...this.children)}attach(J){if(this.updateWorldMatrix(!0,!1),k9.copy(this.matrixWorld).invert(),J.parent!==null)J.parent.updateWorldMatrix(!0,!1),k9.multiply(J.parent.matrixWorld);return J.applyMatrix4(k9),J.removeFromParent(),J.parent=this,this.children.push(J),J.updateWorldMatrix(!1,!0),J.dispatchEvent(lW),O8.child=J,this.dispatchEvent(O8),O8.child=null,this}getObjectById(J){return this.getObjectByProperty("id",J)}getObjectByName(J){return this.getObjectByProperty("name",J)}getObjectByProperty(J,Q){if(this[J]===Q)return this;for(let $=0,W=this.children.length;$<W;$++){let K=this.children[$].getObjectByProperty(J,Q);if(K!==void 0)return K}return}getObjectsByProperty(J,Q,$=[]){if(this[J]===Q)$.push(this);let W=this.children;for(let Z=0,K=W.length;Z<K;Z++)W[Z].getObjectsByProperty(J,Q,$);return $}getWorldPosition(J){return this.updateWorldMatrix(!0,!1),J.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(J){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(l8,J,sY),J}getWorldScale(J){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(l8,iY,J),J}getWorldDirection(J){this.updateWorldMatrix(!0,!1);let Q=this.matrixWorld.elements;return J.set(Q[8],Q[9],Q[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(J){J(this);let Q=this.children;for(let $=0,W=Q.length;$<W;$++)Q[$].traverse(J)}traverseVisible(J){if(this.visible===!1)return;J(this);let Q=this.children;for(let $=0,W=Q.length;$<W;$++)Q[$].traverseVisible(J)}traverseAncestors(J){let Q=this.parent;if(Q!==null)J(Q),Q.traverseAncestors(J)}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let J=this.pivot;if(J!==null){let{x:Q,y:$,z:W}=J,Z=this.matrix.elements;Z[12]+=Q-Z[0]*Q-Z[4]*$-Z[8]*W,Z[13]+=$-Z[1]*Q-Z[5]*$-Z[9]*W,Z[14]+=W-Z[2]*Q-Z[6]*$-Z[10]*W}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(J){if(this.matrixAutoUpdate)this.updateMatrix();if(this.matrixWorldNeedsUpdate||J){if(this.matrixWorldAutoUpdate===!0)if(this.parent===null)this.matrixWorld.copy(this.matrix);else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix);this.matrixWorldNeedsUpdate=!1,J=!0}let Q=this.children;for(let $=0,W=Q.length;$<W;$++)Q[$].updateMatrixWorld(J)}updateWorldMatrix(J,Q,$=!1){let W=this.parent;if(J===!0&&W!==null)W.updateWorldMatrix(!0,!1);if(this.matrixAutoUpdate)this.updateMatrix();if(this.matrixWorldNeedsUpdate||$){if(this.matrixWorldAutoUpdate===!0)if(this.parent===null)this.matrixWorld.copy(this.matrix);else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix);this.matrixWorldNeedsUpdate=!1,$=!0}if(Q===!0){let Z=this.children;for(let K=0,H=Z.length;K<H;K++)Z[K].updateWorldMatrix(!1,!0,$)}}toJSON(J){let Q=J===void 0||typeof J==="string",$={};if(Q)J={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},$.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"};let W={};if(W.uuid=this.uuid,W.type=this.type,W.name=this.name,W.castShadow=this.castShadow,W.receiveShadow=this.receiveShadow,W.visible=this.visible,W.frustumCulled=this.frustumCulled,W.renderOrder=this.renderOrder,W.static=this.static,W.matrixAutoUpdate=this.matrixAutoUpdate,Object.keys(this.userData).length>0)W.userData=this.userData;if(W.layers=this.layers.mask,W.matrix=this.matrix.toArray(),W.up=this.up.toArray(),this.pivot!==null)W.pivot=this.pivot.toArray();if(this.morphTargetDictionary!==void 0)W.morphTargetDictionary=Object.assign({},this.morphTargetDictionary);if(this.morphTargetInfluences!==void 0)W.morphTargetInfluences=this.morphTargetInfluences.slice();if(this.isInstancedMesh){if(W.type="InstancedMesh",W.count=this.count,W.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null)W.instanceColor=this.instanceColor.toJSON()}if(this.isBatchedMesh){if(W.type="BatchedMesh",W.perObjectFrustumCulled=this.perObjectFrustumCulled,W.sortObjects=this.sortObjects,W.drawRanges=this._drawRanges,W.reservedRanges=this._reservedRanges,W.geometryInfo=this._geometryInfo.map((H)=>({...H,boundingBox:H.boundingBox?H.boundingBox.toJSON():void 0,boundingSphere:H.boundingSphere?H.boundingSphere.toJSON():void 0})),W.instanceInfo=this._instanceInfo.map((H)=>({...H})),W.availableInstanceIds=this._availableInstanceIds.slice(),W.availableGeometryIds=this._availableGeometryIds.slice(),W.nextIndexStart=this._nextIndexStart,W.nextVertexStart=this._nextVertexStart,W.geometryCount=this._geometryCount,W.maxInstanceCount=this._maxInstanceCount,W.maxVertexCount=this._maxVertexCount,W.maxIndexCount=this._maxIndexCount,W.geometryInitialized=this._geometryInitialized,W.matricesTexture=this._matricesTexture.toJSON(J),W.indirectTexture=this._indirectTexture.toJSON(J),this._colorsTexture!==null)W.colorsTexture=this._colorsTexture.toJSON(J);if(this.boundingSphere!==null)W.boundingSphere=this.boundingSphere.toJSON();if(this.boundingBox!==null)W.boundingBox=this.boundingBox.toJSON()}function Z(H,Y){if(H[Y.uuid]===void 0)H[Y.uuid]=Y.toJSON(J);return Y.uuid}if(this.isScene){if(this.background){if(this.background.isColor)W.background=this.background.toJSON();else if(this.background.isTexture)W.background=this.background.toJSON(J).uuid}if(this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0)W.environment=this.environment.toJSON(J).uuid}else if(this.isMesh||this.isLine||this.isPoints){W.geometry=Z(J.geometries,this.geometry);let H=this.geometry.parameters;if(H!==void 0&&H.shapes!==void 0){let Y=H.shapes;if(Array.isArray(Y))for(let X=0,U=Y.length;X<U;X++){let G=Y[X];Z(J.shapes,G)}else Z(J.shapes,Y)}}if(this.isSkinnedMesh){if(W.bindMode=this.bindMode,W.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0)Z(J.skeletons,this.skeleton),W.skeleton=this.skeleton.uuid}if(this.material!==void 0)if(Array.isArray(this.material)){let H=[];for(let Y=0,X=this.material.length;Y<X;Y++)H.push(Z(J.materials,this.material[Y]));W.material=H}else W.material=Z(J.materials,this.material);if(this.children.length>0){W.children=[];for(let H=0;H<this.children.length;H++)W.children.push(this.children[H].toJSON(J).object)}if(this.animations.length>0){W.animations=[];for(let H=0;H<this.animations.length;H++){let Y=this.animations[H];W.animations.push(Z(J.animations,Y))}}if(Q){let H=K(J.geometries),Y=K(J.materials),X=K(J.textures),U=K(J.images),G=K(J.shapes),E=K(J.skeletons),N=K(J.animations),q=K(J.nodes);if(H.length>0)$.geometries=H;if(Y.length>0)$.materials=Y;if(X.length>0)$.textures=X;if(U.length>0)$.images=U;if(G.length>0)$.shapes=G;if(E.length>0)$.skeletons=E;if(N.length>0)$.animations=N;if(q.length>0)$.nodes=q}return $.object=W,$;function K(H){let Y=[];for(let X in H){let U=H[X];delete U.metadata,Y.push(U)}return Y}}clone(J){return new this.constructor().copy(this,J)}copy(J,Q=!0){if(this.name=J.name,this.up.copy(J.up),this.position.copy(J.position),this.rotation.order=J.rotation.order,this.quaternion.copy(J.quaternion),this.scale.copy(J.scale),this.pivot=J.pivot!==null?J.pivot.clone():null,this.matrix.copy(J.matrix),this.matrixWorld.copy(J.matrixWorld),this.matrixAutoUpdate=J.matrixAutoUpdate,this.matrixWorldAutoUpdate=J.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=J.matrixWorldNeedsUpdate,this.layers.mask=J.layers.mask,this.visible=J.visible,this.castShadow=J.castShadow,this.receiveShadow=J.receiveShadow,this.frustumCulled=J.frustumCulled,this.renderOrder=J.renderOrder,this.static=J.static,this.animations=J.animations.slice(),this.userData=JSON.parse(JSON.stringify(J.userData)),Q===!0)for(let $=0;$<J.children.length;$++){let W=J.children[$];this.add(W.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}}OJ.DEFAULT_UP=new v(0,1,0);OJ.DEFAULT_MATRIX_AUTO_UPDATE=!0;OJ.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;class w8 extends OJ{constructor(){super();this.isGroup=!0,this.type="Group"}}var aY={type:"move"};class q7{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){if(this._hand===null)this._hand=new w8,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1};return this._hand}getTargetRaySpace(){if(this._targetRay===null)this._targetRay=new w8,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new v,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new v;return this._targetRay}getGripSpace(){if(this._grip===null)this._grip=new w8,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new v,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new v,this._grip.eventsEnabled=!1;return this._grip}dispatchEvent(J){if(this._targetRay!==null)this._targetRay.dispatchEvent(J);if(this._grip!==null)this._grip.dispatchEvent(J);if(this._hand!==null)this._hand.dispatchEvent(J);return this}connect(J){if(J&&J.hand){let Q=this._hand;if(Q)for(let $ of J.hand.values())this._getHandJoint(Q,$)}return this.dispatchEvent({type:"connected",data:J}),this}disconnect(J){if(this.dispatchEvent({type:"disconnected",data:J}),this._targetRay!==null)this._targetRay.visible=!1;if(this._grip!==null)this._grip.visible=!1;if(this._hand!==null)this._hand.visible=!1;return this}update(J,Q,$){let W=null,Z=null,K=null,H=this._targetRay,Y=this._grip,X=this._hand;if(J&&Q.session.visibilityState!=="visible-blurred"){if(X&&J.hand){K=!0;for(let R of J.hand.values()){let V=Q.getJointPose(R,$),F=this._getHandJoint(X,R);if(V!==null)F.matrix.fromArray(V.transform.matrix),F.matrix.decompose(F.position,F.quaternion,F.scale),F.matrixWorldNeedsUpdate=!0,F.jointRadius=V.radius;F.visible=V!==null}let U=X.joints["index-finger-tip"],G=X.joints["thumb-tip"],E=U.position.distanceTo(G.position),N=0.02,q=0.005;if(X.inputState.pinching&&E>N+q)X.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:J.handedness,target:this});else if(!X.inputState.pinching&&E<=N-q)X.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:J.handedness,target:this})}else if(Y!==null&&J.gripSpace){if(Z=Q.getPose(J.gripSpace,$),Z!==null){if(Y.matrix.fromArray(Z.transform.matrix),Y.matrix.decompose(Y.position,Y.quaternion,Y.scale),Y.matrixWorldNeedsUpdate=!0,Z.linearVelocity)Y.hasLinearVelocity=!0,Y.linearVelocity.copy(Z.linearVelocity);else Y.hasLinearVelocity=!1;if(Z.angularVelocity)Y.hasAngularVelocity=!0,Y.angularVelocity.copy(Z.angularVelocity);else Y.hasAngularVelocity=!1;if(Y.eventsEnabled)Y.dispatchEvent({type:"gripUpdated",data:J,target:this})}}if(H!==null){if(W=Q.getPose(J.targetRaySpace,$),W===null&&Z!==null)W=Z;if(W!==null){if(H.matrix.fromArray(W.transform.matrix),H.matrix.decompose(H.position,H.quaternion,H.scale),H.matrixWorldNeedsUpdate=!0,W.linearVelocity)H.hasLinearVelocity=!0,H.linearVelocity.copy(W.linearVelocity);else H.hasLinearVelocity=!1;if(W.angularVelocity)H.hasAngularVelocity=!0,H.angularVelocity.copy(W.angularVelocity);else H.hasAngularVelocity=!1;this.dispatchEvent(aY)}}}if(H!==null)H.visible=W!==null;if(Y!==null)Y.visible=Z!==null;if(X!==null)X.visible=K!==null;return this}_getHandJoint(J,Q){if(J.joints[Q.jointName]===void 0){let $=new w8;$.matrixAutoUpdate=!1,$.visible=!1,J.joints[Q.jointName]=$,J.add($)}return J.joints[Q.jointName]}}var SK={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},j9={h:0,s:0,l:0},w7={h:0,s:0,l:0};function s6(J,Q,$){if($<0)$+=1;if($>1)$-=1;if($<0.16666666666666666)return J+(Q-J)*6*$;if($<0.5)return Q;if($<0.6666666666666666)return J+(Q-J)*6*(0.6666666666666666-$);return J}class g0{constructor(J,Q,$){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(J,Q,$)}set(J,Q,$){if(Q===void 0&&$===void 0){let W=J;if(W&&W.isColor)this.copy(W);else if(typeof W==="number")this.setHex(W);else if(typeof W==="string")this.setStyle(W)}else this.setRGB(J,Q,$);return this}setScalar(J){return this.r=J,this.g=J,this.b=J,this}setHex(J,Q="srgb"){return J=Math.floor(J),this.r=(J>>16&255)/255,this.g=(J>>8&255)/255,this.b=(J&255)/255,t0.colorSpaceToWorking(this,Q),this}setRGB(J,Q,$,W=t0.workingColorSpace){return this.r=J,this.g=Q,this.b=$,t0.colorSpaceToWorking(this,W),this}setHSL(J,Q,$,W=t0.workingColorSpace){if(J=_$(J,1),Q=m0(Q,0,1),$=m0($,0,1),Q===0)this.r=this.g=this.b=$;else{let Z=$<=0.5?$*(1+Q):$+Q-$*Q,K=2*$-Z;this.r=s6(K,Z,J+0.3333333333333333),this.g=s6(K,Z,J),this.b=s6(K,Z,J-0.3333333333333333)}return t0.colorSpaceToWorking(this,W),this}setStyle(J,Q="srgb"){function $(Z){if(Z===void 0)return;if(parseFloat(Z)<1)w0("Color: Alpha component of "+J+" will be ignored.")}let W;if(W=/^(\w+)\(([^\)]*)\)/.exec(J)){let Z,K=W[1],H=W[2];switch(K){case"rgb":case"rgba":if(Z=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(H))return $(Z[4]),this.setRGB(Math.min(255,parseInt(Z[1],10))/255,Math.min(255,parseInt(Z[2],10))/255,Math.min(255,parseInt(Z[3],10))/255,Q);if(Z=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(H))return $(Z[4]),this.setRGB(Math.min(100,parseFloat(Z[1]))/100,Math.min(100,parseFloat(Z[2]))/100,Math.min(100,parseFloat(Z[3]))/100,Q);break;case"hsl":case"hsla":if(Z=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(H))return $(Z[4]),this.setHSL(parseFloat(Z[1])/360,parseFloat(Z[2])/100,parseFloat(Z[3])/100,Q);break;default:w0("Color: Unknown color model "+J)}}else if(W=/^\#([A-Fa-f\d]+)$/.exec(J)){let Z=W[1],K=Z.length;if(K===3)return this.setRGB(parseInt(Z.charAt(0),16)/15,parseInt(Z.charAt(1),16)/15,parseInt(Z.charAt(2),16)/15,Q);else if(K===6)return this.setHex(parseInt(Z,16),Q);else w0("Color: Invalid hex color "+J)}else if(J&&J.length>0)return this.setColorName(J,Q);return this}setColorName(J,Q="srgb"){let $=SK[J.toLowerCase()];if($!==void 0)this.setHex($,Q);else w0("Color: Unknown color "+J);return this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(J){return this.r=J.r,this.g=J.g,this.b=J.b,this}copySRGBToLinear(J){return this.r=A9(J.r),this.g=A9(J.g),this.b=A9(J.b),this}copyLinearToSRGB(J){return this.r=T8(J.r),this.g=T8(J.g),this.b=T8(J.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(J="srgb"){return t0.workingToColorSpace(yJ.copy(this),J),Math.round(m0(yJ.r*255,0,255))*65536+Math.round(m0(yJ.g*255,0,255))*256+Math.round(m0(yJ.b*255,0,255))}getHexString(J="srgb"){return("000000"+this.getHex(J).toString(16)).slice(-6)}getHSL(J,Q=t0.workingColorSpace){t0.workingToColorSpace(yJ.copy(this),Q);let{r:$,g:W,b:Z}=yJ,K=Math.max($,W,Z),H=Math.min($,W,Z),Y,X,U=(H+K)/2;if(H===K)Y=0,X=0;else{let G=K-H;switch(X=U<=0.5?G/(K+H):G/(2-K-H),K){case $:Y=(W-Z)/G+(W<Z?6:0);break;case W:Y=(Z-$)/G+2;break;case Z:Y=($-W)/G+4;break}Y/=6}return J.h=Y,J.s=X,J.l=U,J}getRGB(J,Q=t0.workingColorSpace){return t0.workingToColorSpace(yJ.copy(this),Q),J.r=yJ.r,J.g=yJ.g,J.b=yJ.b,J}getStyle(J="srgb"){t0.workingToColorSpace(yJ.copy(this),J);let{r:Q,g:$,b:W}=yJ;if(J!=="srgb")return`color(${J} ${Q.toFixed(3)} ${$.toFixed(3)} ${W.toFixed(3)})`;return`rgb(${Math.round(Q*255)},${Math.round($*255)},${Math.round(W*255)})`}offsetHSL(J,Q,$){return this.getHSL(j9),this.setHSL(j9.h+J,j9.s+Q,j9.l+$)}add(J){return this.r+=J.r,this.g+=J.g,this.b+=J.b,this}addColors(J,Q){return this.r=J.r+Q.r,this.g=J.g+Q.g,this.b=J.b+Q.b,this}addScalar(J){return this.r+=J,this.g+=J,this.b+=J,this}sub(J){return this.r=Math.max(0,this.r-J.r),this.g=Math.max(0,this.g-J.g),this.b=Math.max(0,this.b-J.b),this}multiply(J){return this.r*=J.r,this.g*=J.g,this.b*=J.b,this}multiplyScalar(J){return this.r*=J,this.g*=J,this.b*=J,this}lerp(J,Q){return this.r+=(J.r-this.r)*Q,this.g+=(J.g-this.g)*Q,this.b+=(J.b-this.b)*Q,this}lerpColors(J,Q,$){return this.r=J.r+(Q.r-J.r)*$,this.g=J.g+(Q.g-J.g)*$,this.b=J.b+(Q.b-J.b)*$,this}lerpHSL(J,Q){this.getHSL(j9),J.getHSL(w7);let $=e8(j9.h,w7.h,Q),W=e8(j9.s,w7.s,Q),Z=e8(j9.l,w7.l,Q);return this.setHSL($,W,Z),this}setFromVector3(J){return this.r=J.x,this.g=J.y,this.b=J.z,this}applyMatrix3(J){let Q=this.r,$=this.g,W=this.b,Z=J.elements;return this.r=Z[0]*Q+Z[3]*$+Z[6]*W,this.g=Z[1]*Q+Z[4]*$+Z[7]*W,this.b=Z[2]*Q+Z[5]*$+Z[8]*W,this}equals(J){return J.r===this.r&&J.g===this.g&&J.b===this.b}fromArray(J,Q=0){return this.r=J[Q],this.g=J[Q+1],this.b=J[Q+2],this}toArray(J=[],Q=0){return J[Q]=this.r,J[Q+1]=this.g,J[Q+2]=this.b,J}fromBufferAttribute(J,Q){return this.r=J.getX(Q),this.g=J.getY(Q),this.b=J.getZ(Q),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}}var yJ=new g0;g0.NAMES=SK;class y${constructor(J,Q=0.00025){this.isFogExp2=!0,this.name="",this.color=new g0(J),this.density=Q}clone(){return new y$(this.color,this.density)}toJSON(){return{type:"FogExp2",name:this.name,color:this.color.getHex(),density:this.density}}}class jK extends OJ{constructor(){super();if(this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Z9,this.environmentIntensity=1,this.environmentRotation=new Z9,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__!=="undefined")__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(J,Q){return super.copy(J,Q),this.background=J.background!==null?J.background.clone():null,this.environment=J.environment!==null?J.environment.clone():null,this.fog=J.fog!==null?J.fog.clone():null,this.backgroundBlurriness=J.backgroundBlurriness,this.backgroundIntensity=J.backgroundIntensity,this.backgroundRotation.copy(J.backgroundRotation),this.environmentIntensity=J.environmentIntensity,this.environmentRotation.copy(J.environmentRotation),this.overrideMaterial=J.overrideMaterial!==null?J.overrideMaterial.clone():null,this.matrixAutoUpdate=J.matrixAutoUpdate,this}toJSON(J){let Q=super.toJSON(J);if(this.fog!==null)Q.object.fog=this.fog.toJSON();return Q.object.backgroundBlurriness=this.backgroundBlurriness,Q.object.backgroundIntensity=this.backgroundIntensity,Q.object.backgroundRotation=this.backgroundRotation.toArray(),Q.object.environmentIntensity=this.environmentIntensity,Q.object.environmentRotation=this.environmentRotation.toArray(),Q}}var $9=new v,L9=new v,i6=new v,V9=new v,R8=new v,M8=new v,dW=new v,o6=new v,a6=new v,r6=new v,t6=new GJ,e6=new GJ,JQ=new GJ;class aJ{constructor(J=new v,Q=new v,$=new v){this.a=J,this.b=Q,this.c=$}static getNormal(J,Q,$,W){W.subVectors($,Q),$9.subVectors(J,Q),W.cross($9);let Z=W.lengthSq();if(Z>0)return W.multiplyScalar(1/Math.sqrt(Z));return W.set(0,0,0)}static getBarycoord(J,Q,$,W,Z){$9.subVectors(W,Q),L9.subVectors($,Q),i6.subVectors(J,Q);let K=$9.dot($9),H=$9.dot(L9),Y=$9.dot(i6),X=L9.dot(L9),U=L9.dot(i6),G=K*X-H*H;if(G===0)return Z.set(0,0,0),null;let E=1/G,N=(X*Y-H*U)*E,q=(K*U-H*Y)*E;return Z.set(1-N-q,q,N)}static containsPoint(J,Q,$,W){if(this.getBarycoord(J,Q,$,W,V9)===null)return!1;return V9.x>=0&&V9.y>=0&&V9.x+V9.y<=1}static getInterpolation(J,Q,$,W,Z,K,H,Y){if(this.getBarycoord(J,Q,$,W,V9)===null){if(Y.x=0,Y.y=0,"z"in Y)Y.z=0;if("w"in Y)Y.w=0;return null}return Y.setScalar(0),Y.addScaledVector(Z,V9.x),Y.addScaledVector(K,V9.y),Y.addScaledVector(H,V9.z),Y}static getInterpolatedAttribute(J,Q,$,W,Z,K){return t6.setScalar(0),e6.setScalar(0),JQ.setScalar(0),t6.fromBufferAttribute(J,Q),e6.fromBufferAttribute(J,$),JQ.fromBufferAttribute(J,W),K.setScalar(0),K.addScaledVector(t6,Z.x),K.addScaledVector(e6,Z.y),K.addScaledVector(JQ,Z.z),K}static isFrontFacing(J,Q,$,W){return $9.subVectors($,Q),L9.subVectors(J,Q),$9.cross(L9).dot(W)<0}set(J,Q,$){return this.a.copy(J),this.b.copy(Q),this.c.copy($),this}setFromPointsAndIndices(J,Q,$,W){return this.a.copy(J[Q]),this.b.copy(J[$]),this.c.copy(J[W]),this}setFromAttributeAndIndices(J,Q,$,W){return this.a.fromBufferAttribute(J,Q),this.b.fromBufferAttribute(J,$),this.c.fromBufferAttribute(J,W),this}clone(){return new this.constructor().copy(this)}copy(J){return this.a.copy(J.a),this.b.copy(J.b),this.c.copy(J.c),this}getArea(){return $9.subVectors(this.c,this.b),L9.subVectors(this.a,this.b),$9.cross(L9).length()*0.5}getMidpoint(J){return J.addVectors(this.a,this.b).add(this.c).multiplyScalar(0.3333333333333333)}getNormal(J){return aJ.getNormal(this.a,this.b,this.c,J)}getPlane(J){return J.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(J,Q){return aJ.getBarycoord(J,this.a,this.b,this.c,Q)}getInterpolation(J,Q,$,W,Z){return aJ.getInterpolation(J,this.a,this.b,this.c,Q,$,W,Z)}containsPoint(J){return aJ.containsPoint(J,this.a,this.b,this.c)}isFrontFacing(J){return aJ.isFrontFacing(this.a,this.b,this.c,J)}intersectsBox(J){return J.intersectsTriangle(this)}closestPointToPoint(J,Q){let $=this.a,W=this.b,Z=this.c,K,H;R8.subVectors(W,$),M8.subVectors(Z,$),o6.subVectors(J,$);let Y=R8.dot(o6),X=M8.dot(o6);if(Y<=0&&X<=0)return Q.copy($);a6.subVectors(J,W);let U=R8.dot(a6),G=M8.dot(a6);if(U>=0&&G<=U)return Q.copy(W);let E=Y*G-U*X;if(E<=0&&Y>=0&&U<=0&&Y-U>0)return K=Y/(Y-U),Q.copy($).addScaledVector(R8,K);r6.subVectors(J,Z);let N=R8.dot(r6),q=M8.dot(r6);if(q>=0&&N<=q)return Q.copy(Z);let R=N*X-Y*q;if(R<=0&&X>=0&&q<=0)return H=X/(X-q),Q.copy($).addScaledVector(M8,H);let V=U*q-N*G;if(V<=0&&G-U>=0&&N-q>=0)return dW.subVectors(Z,W),H=(G-U)/(G-U+(N-q)),Q.copy(W).addScaledVector(dW,H);let F=1/(V+R+E);return K=R*F,H=E*F,Q.copy($).addScaledVector(R8,K).addScaledVector(M8,H)}equals(J){return J.a.equals(this.a)&&J.b.equals(this.b)&&J.c.equals(this.c)}}class mJ{constructor(J=new v(1/0,1/0,1/0),Q=new v(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=J,this.max=Q}set(J,Q){return this.min.copy(J),this.max.copy(Q),this}setFromArray(J){this.makeEmpty();for(let Q=0,$=J.length;Q<$;Q+=3)this.expandByPoint(W9.fromArray(J,Q));return this}setFromBufferAttribute(J){this.makeEmpty();for(let Q=0,$=J.count;Q<$;Q++)this.expandByPoint(W9.fromBufferAttribute(J,Q));return this}setFromPoints(J){this.makeEmpty();for(let Q=0,$=J.length;Q<$;Q++)this.expandByPoint(J[Q]);return this}setFromCenterAndSize(J,Q){let $=W9.copy(Q).multiplyScalar(0.5);return this.min.copy(J).sub($),this.max.copy(J).add($),this}setFromObject(J,Q=!1){return this.makeEmpty(),this.expandByObject(J,Q)}clone(){return new this.constructor().copy(this)}copy(J){return this.min.copy(J.min),this.max.copy(J.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(J){return this.isEmpty()?J.set(0,0,0):J.addVectors(this.min,this.max).multiplyScalar(0.5)}getSize(J){return this.isEmpty()?J.set(0,0,0):J.subVectors(this.max,this.min)}expandByPoint(J){return this.min.min(J),this.max.max(J),this}expandByVector(J){return this.min.sub(J),this.max.add(J),this}expandByScalar(J){return this.min.addScalar(-J),this.max.addScalar(J),this}expandByObject(J,Q=!1){J.updateWorldMatrix(!1,!1);let $=J.geometry;if($!==void 0){let Z=$.getAttribute("position");if(Q===!0&&Z!==void 0&&J.isInstancedMesh!==!0&&J.isBatchedMesh!==!0)for(let K=0,H=Z.count;K<H;K++){if(J.isMesh===!0)J.getVertexPosition(K,W9);else W9.fromBufferAttribute(Z,K);W9.applyMatrix4(J.matrixWorld),this.expandByPoint(W9)}else{if(J.boundingBox!==void 0){if(J.boundingBox===null)J.computeBoundingBox();T7.copy(J.boundingBox)}else{if($.boundingBox===null)$.computeBoundingBox();T7.copy($.boundingBox)}T7.applyMatrix4(J.matrixWorld),this.union(T7)}}let W=J.children;for(let Z=0,K=W.length;Z<K;Z++)this.expandByObject(W[Z],Q);return this}containsPoint(J){return J.x>=this.min.x&&J.x<=this.max.x&&J.y>=this.min.y&&J.y<=this.max.y&&J.z>=this.min.z&&J.z<=this.max.z}containsBox(J){return this.min.x<=J.min.x&&J.max.x<=this.max.x&&this.min.y<=J.min.y&&J.max.y<=this.max.y&&this.min.z<=J.min.z&&J.max.z<=this.max.z}getParameter(J,Q){return Q.set((J.x-this.min.x)/(this.max.x-this.min.x),(J.y-this.min.y)/(this.max.y-this.min.y),(J.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(J){return J.max.x>=this.min.x&&J.min.x<=this.max.x&&J.max.y>=this.min.y&&J.min.y<=this.max.y&&J.max.z>=this.min.z&&J.min.z<=this.max.z}intersectsSphere(J){return this.clampPoint(J.center,W9),W9.distanceToSquared(J.center)<=J.radius*J.radius}intersectsPlane(J){let Q,$;if(J.normal.x>0)Q=J.normal.x*this.min.x,$=J.normal.x*this.max.x;else Q=J.normal.x*this.max.x,$=J.normal.x*this.min.x;if(J.normal.y>0)Q+=J.normal.y*this.min.y,$+=J.normal.y*this.max.y;else Q+=J.normal.y*this.max.y,$+=J.normal.y*this.min.y;if(J.normal.z>0)Q+=J.normal.z*this.min.z,$+=J.normal.z*this.max.z;else Q+=J.normal.z*this.max.z,$+=J.normal.z*this.min.z;return Q<=-J.constant&&$>=-J.constant}intersectsTriangle(J){if(this.isEmpty())return!1;this.getCenter(d8),S7.subVectors(this.max,d8),k8.subVectors(J.a,d8),L8.subVectors(J.b,d8),V8.subVectors(J.c,d8),y9.subVectors(L8,k8),v9.subVectors(V8,L8),a9.subVectors(k8,V8);let Q=[0,-y9.z,y9.y,0,-v9.z,v9.y,0,-a9.z,a9.y,y9.z,0,-y9.x,v9.z,0,-v9.x,a9.z,0,-a9.x,-y9.y,y9.x,0,-v9.y,v9.x,0,-a9.y,a9.x,0];if(!QQ(Q,k8,L8,V8,S7))return!1;if(Q=[1,0,0,0,1,0,0,0,1],!QQ(Q,k8,L8,V8,S7))return!1;return j7.crossVectors(y9,v9),Q=[j7.x,j7.y,j7.z],QQ(Q,k8,L8,V8,S7)}clampPoint(J,Q){return Q.copy(J).clamp(this.min,this.max)}distanceToPoint(J){return this.clampPoint(J,W9).distanceTo(J)}getBoundingSphere(J){if(this.isEmpty())J.makeEmpty();else this.getCenter(J.center),J.radius=this.getSize(W9).length()*0.5;return J}intersect(J){if(this.min.max(J.min),this.max.min(J.max),this.isEmpty())this.makeEmpty();return this}union(J){return this.min.min(J.min),this.max.max(J.max),this}applyMatrix4(J){if(this.isEmpty())return this;return B9[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(J),B9[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(J),B9[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(J),B9[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(J),B9[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(J),B9[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(J),B9[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(J),B9[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(J),this.setFromPoints(B9),this}translate(J){return this.min.add(J),this.max.add(J),this}equals(J){return J.min.equals(this.min)&&J.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(J){return this.min.fromArray(J.min),this.max.fromArray(J.max),this}}var B9=[new v,new v,new v,new v,new v,new v,new v,new v],W9=new v,T7=new mJ,k8=new v,L8=new v,V8=new v,y9=new v,v9=new v,a9=new v,d8=new v,S7=new v,j7=new v,r9=new v;function QQ(J,Q,$,W,Z){for(let K=0,H=J.length-3;K<=H;K+=3){r9.fromArray(J,K);let Y=Z.x*Math.abs(r9.x)+Z.y*Math.abs(r9.y)+Z.z*Math.abs(r9.z),X=Q.dot(r9),U=$.dot(r9),G=W.dot(r9);if(Math.max(-Math.max(X,U,G),Math.min(X,U,G))>Y)return!1}return!0}var kJ=new v,y7=new X0,rY=0;class nJ extends F9{constructor(J,Q,$=!1){super();if(Array.isArray(J))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:rY++}),this.name="",this.array=J,this.itemSize=Q,this.count=J!==void 0?J.length/Q:0,this.normalized=$,this.usage=35044,this.updateRanges=[],this.gpuType=1015,this.version=0,this._normalizationScale=J!==void 0?R6(J):void 0}onUploadCallback(){}set needsUpdate(J){if(J===!0)this.version++}setUsage(J){return this.usage=J,this}addUpdateRange(J,Q){this.updateRanges.push({start:J,count:Q})}clearUpdateRanges(){this.updateRanges.length=0}copy(J){return this.name=J.name,this.array=new J.array.constructor(J.array),this.itemSize=J.itemSize,this.count=J.count,this.normalized=J.normalized,this.usage=J.usage,this.gpuType=J.gpuType,this._normalizationScale=J._normalizationScale,this}copyAt(J,Q,$){J*=this.itemSize,$*=Q.itemSize;for(let W=0,Z=this.itemSize;W<Z;W++)this.array[J+W]=Q.array[$+W];return this}copyArray(J){return this.array.set(J),this}applyMatrix3(J){if(this.itemSize===2)for(let Q=0,$=this.count;Q<$;Q++)y7.fromBufferAttribute(this,Q),y7.applyMatrix3(J),this.setXY(Q,y7.x,y7.y);else if(this.itemSize===3)for(let Q=0,$=this.count;Q<$;Q++)kJ.fromBufferAttribute(this,Q),kJ.applyMatrix3(J),this.setXYZ(Q,kJ.x,kJ.y,kJ.z);return this}applyMatrix4(J){for(let Q=0,$=this.count;Q<$;Q++)kJ.fromBufferAttribute(this,Q),kJ.applyMatrix4(J),this.setXYZ(Q,kJ.x,kJ.y,kJ.z);return this}applyNormalMatrix(J){for(let Q=0,$=this.count;Q<$;Q++)kJ.fromBufferAttribute(this,Q),kJ.applyNormalMatrix(J),this.setXYZ(Q,kJ.x,kJ.y,kJ.z);return this}transformDirection(J){for(let Q=0,$=this.count;Q<$;Q++)kJ.fromBufferAttribute(this,Q),kJ.transformDirection(J),this.setXYZ(Q,kJ.x,kJ.y,kJ.z);return this}set(J,Q=0){return this.array.set(J,Q),this}getComponent(J,Q){let $=this.array[J*this.itemSize+Q];if(this.normalized)$=this._denormalize($);return $}setComponent(J,Q,$){if(this.normalized)$=this._normalize($);return this.array[J*this.itemSize+Q]=$,this}getX(J){let Q=this.array[J*this.itemSize];if(this.normalized)Q=this._denormalize(Q);return Q}setX(J,Q){if(this.normalized)Q=this._normalize(Q);return this.array[J*this.itemSize]=Q,this}getY(J){let Q=this.array[J*this.itemSize+1];if(this.normalized)Q=this._denormalize(Q);return Q}setY(J,Q){if(this.normalized)Q=this._normalize(Q);return this.array[J*this.itemSize+1]=Q,this}getZ(J){let Q=this.array[J*this.itemSize+2];if(this.normalized)Q=this._denormalize(Q);return Q}setZ(J,Q){if(this.normalized)Q=this._normalize(Q);return this.array[J*this.itemSize+2]=Q,this}getW(J){let Q=this.array[J*this.itemSize+3];if(this.normalized)Q=this._denormalize(Q);return Q}setW(J,Q){if(this.normalized)Q=this._normalize(Q);return this.array[J*this.itemSize+3]=Q,this}setXY(J,Q,$){if(J*=this.itemSize,this.normalized)Q=this._normalize(Q),$=this._normalize($);return this.array[J+0]=Q,this.array[J+1]=$,this}setXYZ(J,Q,$,W){if(J*=this.itemSize,this.normalized)Q=this._normalize(Q),$=this._normalize($),W=this._normalize(W);return this.array[J+0]=Q,this.array[J+1]=$,this.array[J+2]=W,this}setXYZW(J,Q,$,W,Z){if(J*=this.itemSize,this.normalized)Q=this._normalize(Q),$=this._normalize($),W=this._normalize(W),Z=this._normalize(Z);return this.array[J+0]=Q,this.array[J+1]=$,this.array[J+2]=W,this.array[J+3]=Z,this}onUpload(J){return this.onUploadCallback=J,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let J={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return J.name=this.name,J.usage=this.usage,J.gpuType=this.gpuType,J}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(J){let Q=this._normalizationScale;return Q!==void 0?Math.max(J/Q,-1):C$(J,this.array)}_normalize(J){let Q=this._normalizationScale;return Q!==void 0?Math.round(J*Q):w$(J,this.array)}}class k6 extends nJ{constructor(J,Q,$){super(new Uint16Array(J),Q,$)}}class L6 extends nJ{constructor(J,Q,$){super(new Uint32Array(J),Q,$)}}class UJ extends nJ{constructor(J,Q,$){super(new Float32Array(J),Q,$)}}var tY=new mJ,u8=new v,$Q=new v;class xJ{constructor(J=new v,Q=-1){this.isSphere=!0,this.center=J,this.radius=Q}set(J,Q){return this.center.copy(J),this.radius=Q,this}setFromPoints(J,Q){let $=this.center;if(Q!==void 0)$.copy(Q);else tY.setFromPoints(J).getCenter($);let W=0;for(let Z=0,K=J.length;Z<K;Z++)W=Math.max(W,$.distanceToSquared(J[Z]));return this.radius=Math.sqrt(W),this}copy(J){return this.center.copy(J.center),this.radius=J.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(J){return J.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(J){return J.distanceTo(this.center)-this.radius}intersectsSphere(J){let Q=this.radius+J.radius;return J.center.distanceToSquared(this.center)<=Q*Q}intersectsBox(J){return J.intersectsSphere(this)}intersectsPlane(J){return Math.abs(J.distanceToPoint(this.center))<=this.radius}clampPoint(J,Q){let $=this.center.distanceToSquared(J);if(Q.copy(J),$>this.radius*this.radius)Q.sub(this.center).normalize(),Q.multiplyScalar(this.radius).add(this.center);return Q}getBoundingBox(J){if(this.isEmpty())return J.makeEmpty(),J;return J.set(this.center,this.center),J.expandByScalar(this.radius),J}applyMatrix4(J){return this.center.applyMatrix4(J),this.radius=this.radius*J.getMaxScaleOnAxis(),this}translate(J){return this.center.add(J),this}expandByPoint(J){if(this.isEmpty())return this.center.copy(J),this.radius=0,this;u8.subVectors(J,this.center);let Q=u8.lengthSq();if(Q>this.radius*this.radius){let $=Math.sqrt(Q),W=($-this.radius)*0.5;this.center.addScaledVector(u8,W/$),this.radius+=W}return this}union(J){if(J.isEmpty())return this;if(this.isEmpty())return this.copy(J),this;if(this.center.equals(J.center)===!0)this.radius=Math.max(this.radius,J.radius);else $Q.subVectors(J.center,this.center).setLength(J.radius),this.expandByPoint(u8.copy(J.center).add($Q)),this.expandByPoint(u8.copy(J.center).sub($Q));return this}equals(J){return J.center.equals(this.center)&&J.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(J){return this.radius=J.radius,this.center.fromArray(J.center),this}}var eY=0,oJ=new s0,WQ=new OJ,B8=new v,cJ=new mJ,c8=new mJ,CJ=new v;class zJ extends F9{constructor(){super();this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:eY++}),this.uuid=H9(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(J){if(Array.isArray(J))this.index=new((zY(J))?L6:k6)(J,1);else this.index=J;return this}setIndirect(J,Q=0){return this.indirect=J,this.indirectOffset=Q,this}getIndirect(){return this.indirect}getAttribute(J){return this.attributes[J]}setAttribute(J,Q){return this.attributes[J]=Q,this}deleteAttribute(J){return delete this.attributes[J],this}hasAttribute(J){return this.attributes[J]!==void 0}addGroup(J,Q,$=0){this.groups.push({start:J,count:Q,materialIndex:$})}clearGroups(){this.groups=[]}setDrawRange(J,Q){this.drawRange.start=J,this.drawRange.count=Q}applyMatrix4(J){let Q=this.attributes.position;if(Q!==void 0)Q.applyMatrix4(J),Q.needsUpdate=!0;let $=this.attributes.normal;if($!==void 0){let Z=new d0().getNormalMatrix(J);$.applyNormalMatrix(Z),$.needsUpdate=!0}let W=this.attributes.tangent;if(W!==void 0)W.transformDirection(J),W.needsUpdate=!0;if(this.boundingBox!==null)this.computeBoundingBox();if(this.boundingSphere!==null)this.computeBoundingSphere();return this._transformed=!0,this}applyQuaternion(J){return oJ.makeRotationFromQuaternion(J),this.applyMatrix4(oJ),this}rotateX(J){return oJ.makeRotationX(J),this.applyMatrix4(oJ),this}rotateY(J){return oJ.makeRotationY(J),this.applyMatrix4(oJ),this}rotateZ(J){return oJ.makeRotationZ(J),this.applyMatrix4(oJ),this}translate(J,Q,$){return oJ.makeTranslation(J,Q,$),this.applyMatrix4(oJ),this}scale(J,Q,$){return oJ.makeScale(J,Q,$),this.applyMatrix4(oJ),this}lookAt(J){return WQ.lookAt(J),WQ.updateMatrix(),this.applyMatrix4(WQ.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(B8).negate(),this.translate(B8.x,B8.y,B8.z),this}setFromPoints(J){let Q=this.getAttribute("position");if(Q===void 0){let $=[];for(let W=0,Z=J.length;W<Z;W++){let K=J[W];$.push(K.x,K.y,K.z||0)}this.setAttribute("position",new UJ($,3))}else{let $=Math.min(J.length,Q.count);for(let W=0;W<$;W++){let Z=J[W];Q.setXYZ(W,Z.x,Z.y,Z.z||0)}if(J.length>Q.count)w0("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry.");Q.needsUpdate=!0}return this}computeBoundingBox(){if(this.boundingBox===null)this.boundingBox=new mJ;let J=this.attributes.position,Q=this.morphAttributes.position;if(J&&J.isGLBufferAttribute){p0("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new v(-1/0,-1/0,-1/0),new v(1/0,1/0,1/0));return}if(J!==void 0){if(this.boundingBox.setFromBufferAttribute(J),Q)for(let $=0,W=Q.length;$<W;$++){let Z=Q[$];if(cJ.setFromBufferAttribute(Z),this.morphTargetsRelative)CJ.addVectors(this.boundingBox.min,cJ.min),this.boundingBox.expandByPoint(CJ),CJ.addVectors(this.boundingBox.max,cJ.max),this.boundingBox.expandByPoint(CJ);else this.boundingBox.expandByPoint(cJ.min),this.boundingBox.expandByPoint(cJ.max)}}else this.boundingBox.makeEmpty();if(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))p0('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){if(this.boundingSphere===null)this.boundingSphere=new xJ;let J=this.attributes.position,Q=this.morphAttributes.position;if(J&&J.isGLBufferAttribute){p0("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new v,1/0);return}if(J){let $=this.boundingSphere.center;if(cJ.setFromBufferAttribute(J),Q)for(let Z=0,K=Q.length;Z<K;Z++){let H=Q[Z];if(c8.setFromBufferAttribute(H),this.morphTargetsRelative)CJ.addVectors(cJ.min,c8.min),cJ.expandByPoint(CJ),CJ.addVectors(cJ.max,c8.max),cJ.expandByPoint(CJ);else cJ.expandByPoint(c8.min),cJ.expandByPoint(c8.max)}cJ.getCenter($);let W=0;for(let Z=0,K=J.count;Z<K;Z++)CJ.fromBufferAttribute(J,Z),W=Math.max(W,$.distanceToSquared(CJ));if(Q)for(let Z=0,K=Q.length;Z<K;Z++){let H=Q[Z],Y=this.morphTargetsRelative;for(let X=0,U=H.count;X<U;X++){if(CJ.fromBufferAttribute(H,X),Y)B8.fromBufferAttribute(J,X),CJ.add(B8);W=Math.max(W,$.distanceToSquared(CJ))}}if(this.boundingSphere.radius=Math.sqrt(W),isNaN(this.boundingSphere.radius))p0('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let J=this.index,Q=this.attributes;if(J===null||Q.position===void 0||Q.normal===void 0||Q.uv===void 0){p0("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let{position:$,normal:W,uv:Z}=Q,K=this.getAttribute("tangent");if(K===void 0||K.count!==$.count)K=new nJ(new Float32Array(4*$.count),4),this.setAttribute("tangent",K);let H=[],Y=[],X=new Uint8Array($.count);for(let B=0;B<$.count;B++)H[B]=new v,Y[B]=new v;let U=new v,G=new v,E=new v,N=new X0,q=new X0,R=new X0,V=new v,F=new v;function D(B,w,f){X[B]=X[w]=X[f]=1,U.fromBufferAttribute($,B),G.fromBufferAttribute($,w),E.fromBufferAttribute($,f),N.fromBufferAttribute(Z,B),q.fromBufferAttribute(Z,w),R.fromBufferAttribute(Z,f),G.sub(U),E.sub(U),q.sub(N),R.sub(N);let S=1/(q.x*R.y-R.x*q.y);if(!isFinite(S))return;V.copy(G).multiplyScalar(R.y).addScaledVector(E,-q.y).multiplyScalar(S),F.copy(E).multiplyScalar(q.x).addScaledVector(G,-R.x).multiplyScalar(S),H[B].add(V),H[w].add(V),H[f].add(V),Y[B].add(F),Y[w].add(F),Y[f].add(F)}let I=this.groups;if(I.length===0)I=[{start:0,count:J.count}];for(let B=0,w=I.length;B<w;++B){let f=I[B],S=f.start,p=f.count;for(let r=S,C=S+p;r<C;r+=3)D(J.getX(r+0),J.getX(r+1),J.getX(r+2))}let z=new v,L=new v,_=new v,P=new v;function O(B){_.fromBufferAttribute(W,B),P.copy(_);let w=H[B];z.copy(w),z.sub(_.multiplyScalar(_.dot(w))).normalize(),L.crossVectors(P,w);let S=L.dot(Y[B])<0?-1:1;K.setXYZW(B,z.x,z.y,z.z,S)}for(let B=0,w=$.count;B<w;++B)if(X[B])O(B);this._transformed=!0}computeVertexNormals(){let J=this.index,Q=this.getAttribute("position");if(Q!==void 0){let $=this.getAttribute("normal");if($===void 0||$.count!==Q.count)$=new nJ(new Float32Array(Q.count*3),3),this.setAttribute("normal",$);else for(let E=0,N=$.count;E<N;E++)$.setXYZ(E,0,0,0);let W=new v,Z=new v,K=new v,H=new v,Y=new v,X=new v,U=new v,G=new v;if(J)for(let E=0,N=J.count;E<N;E+=3){let q=J.getX(E+0),R=J.getX(E+1),V=J.getX(E+2);W.fromBufferAttribute(Q,q),Z.fromBufferAttribute(Q,R),K.fromBufferAttribute(Q,V),U.subVectors(K,Z),G.subVectors(W,Z),U.cross(G),H.fromBufferAttribute($,q),Y.fromBufferAttribute($,R),X.fromBufferAttribute($,V),H.add(U),Y.add(U),X.add(U),$.setXYZ(q,H.x,H.y,H.z),$.setXYZ(R,Y.x,Y.y,Y.z),$.setXYZ(V,X.x,X.y,X.z)}else for(let E=0,N=Q.count;E<N;E+=3)W.fromBufferAttribute(Q,E+0),Z.fromBufferAttribute(Q,E+1),K.fromBufferAttribute(Q,E+2),U.subVectors(K,Z),G.subVectors(W,Z),U.cross(G),$.setXYZ(E+0,U.x,U.y,U.z),$.setXYZ(E+1,U.x,U.y,U.z),$.setXYZ(E+2,U.x,U.y,U.z);this.normalizeNormals(),$.needsUpdate=!0}}normalizeNormals(){let J=this.attributes.normal;for(let Q=0,$=J.count;Q<$;Q++)CJ.fromBufferAttribute(J,Q),CJ.normalize(),J.setXYZ(Q,CJ.x,CJ.y,CJ.z)}toNonIndexed(){function J(H,Y){let{array:X,itemSize:U,normalized:G}=H,E=new X.constructor(Y.length*U),N=0,q=0;for(let R=0,V=Y.length;R<V;R++){if(H.isInterleavedBufferAttribute)N=Y[R]*H.data.stride+H.offset;else N=Y[R]*U;for(let F=0;F<U;F++)E[q++]=X[N++]}return new nJ(E,U,G)}if(this.index===null)return w0("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let Q=new zJ,$=this.index.array,W=this.attributes;for(let H in W){let Y=W[H],X=J(Y,$);Q.setAttribute(H,X)}let Z=this.morphAttributes;for(let H in Z){let Y=[],X=Z[H];for(let U=0,G=X.length;U<G;U++){let E=X[U],N=J(E,$);Y.push(N)}Q.morphAttributes[H]=Y}Q.morphTargetsRelative=this.morphTargetsRelative;let K=this.groups;for(let H=0,Y=K.length;H<Y;H++){let X=K[H];Q.addGroup(X.start,X.count,X.materialIndex)}return Q}toJSON(){let J={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(J.uuid=this.uuid,J.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,J.name=this.name,Object.keys(this.userData).length>0)J.userData=this.userData;if(this.parameters!==void 0&&this._transformed!==!0){let Y=this.parameters;for(let X in Y)if(Y[X]!==void 0)J[X]=Y[X];return J}J.data={attributes:{}};let Q=this.index;if(Q!==null)J.data.index={type:Q.array.constructor.name,array:Array.prototype.slice.call(Q.array)};let $=this.attributes;for(let Y in $){let X=$[Y];J.data.attributes[Y]=X.toJSON(J.data)}let W={},Z=!1;for(let Y in this.morphAttributes){let X=this.morphAttributes[Y],U=[];for(let G=0,E=X.length;G<E;G++){let N=X[G];U.push(N.toJSON(J.data))}if(U.length>0)W[Y]=U,Z=!0}if(Z)J.data.morphAttributes=W,J.data.morphTargetsRelative=this.morphTargetsRelative;let K=this.groups;if(K.length>0)J.data.groups=JSON.parse(JSON.stringify(K));let H=this.boundingSphere;if(H!==null)J.data.boundingSphere=H.toJSON();return J}clone(){return new this.constructor().copy(this)}copy(J){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let Q={};this.name=J.name;let $=J.index;if($!==null)this.setIndex($.clone());let W=J.attributes;for(let X in W){let U=W[X];this.setAttribute(X,U.clone(Q))}let Z=J.morphAttributes;for(let X in Z){let U=[],G=Z[X];for(let E=0,N=G.length;E<N;E++)U.push(G[E].clone(Q));this.morphAttributes[X]=U}this.morphTargetsRelative=J.morphTargetsRelative;let K=J.groups;for(let X=0,U=K.length;X<U;X++){let G=K[X];this.addGroup(G.start,G.count,G.materialIndex)}let H=J.boundingBox;if(H!==null)this.boundingBox=H.clone();let Y=J.boundingSphere;if(Y!==null)this.boundingSphere=Y.clone();return this.drawRange.start=J.drawRange.start,this.drawRange.count=J.drawRange.count,this.userData=J.userData,this._transformed=J._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}}class v${constructor(J,Q){this.isInterleavedBuffer=!0,this.array=J,this.stride=Q,this.count=J!==void 0?J.length/Q:0,this.usage=35044,this.updateRanges=[],this.version=0,this.uuid=H9()}onUploadCallback(){}set needsUpdate(J){if(J===!0)this.version++}setUsage(J){return this.usage=J,this}addUpdateRange(J,Q){this.updateRanges.push({start:J,count:Q})}clearUpdateRanges(){this.updateRanges.length=0}copy(J){return this.array=new J.array.constructor(J.array),this.count=J.count,this.stride=J.stride,this.usage=J.usage,this}copyAt(J,Q,$){J*=this.stride,$*=Q.stride;for(let W=0,Z=this.stride;W<Z;W++)this.array[J+W]=Q.array[$+W];return this}set(J,Q=0){return this.array.set(J,Q),this}clone(J){if(J.arrayBuffers===void 0)J.arrayBuffers={};let Q=uW(this.array);if(J.arrayBuffers[Q]===void 0)J.arrayBuffers[Q]=this.array.slice(0).buffer;let $=new this.array.constructor(J.arrayBuffers[Q]),W=new this.constructor($,this.stride);return W.setUsage(this.usage),W}onUpload(J){return this.onUploadCallback=J,this}toJSON(J){if(J.arrayBuffers===void 0)J.arrayBuffers={};let Q=uW(this.array);if(J.arrayBuffers[Q]===void 0)J.arrayBuffers[Q]=Array.from(new Uint32Array(this.array.slice(0).buffer));let $={uuid:this.uuid,buffer:Q,type:this.array.constructor.name,stride:this.stride};return $.usage=this.usage,$}}function uW(J){if(J.buffer._uuid===void 0)J.buffer._uuid=H9();if(J.byteOffset===0&&J.byteLength===J.buffer.byteLength)return J.buffer._uuid;return J.buffer._uuid+":"+J.byteOffset+":"+J.byteLength}var bJ=new v;class f${constructor(J,Q,$,W=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=J,this.itemSize=Q,this.offset=$,this.normalized=W,this._normalizationScale=J!==void 0?R6(J.array):void 0}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(J){this.data.needsUpdate=J}applyMatrix4(J){for(let Q=0,$=this.data.count;Q<$;Q++)bJ.fromBufferAttribute(this,Q),bJ.applyMatrix4(J),this.setXYZ(Q,bJ.x,bJ.y,bJ.z);return this}applyNormalMatrix(J){for(let Q=0,$=this.count;Q<$;Q++)bJ.fromBufferAttribute(this,Q),bJ.applyNormalMatrix(J),this.setXYZ(Q,bJ.x,bJ.y,bJ.z);return this}transformDirection(J){for(let Q=0,$=this.count;Q<$;Q++)bJ.fromBufferAttribute(this,Q),bJ.transformDirection(J),this.setXYZ(Q,bJ.x,bJ.y,bJ.z);return this}getComponent(J,Q){let $=this.array[J*this.data.stride+this.offset+Q];if(this.normalized)$=this._denormalize($);return $}setComponent(J,Q,$){if(this.normalized)$=this._normalize($);return this.data.array[J*this.data.stride+this.offset+Q]=$,this}setX(J,Q){if(this.normalized)Q=this._normalize(Q);return this.data.array[J*this.data.stride+this.offset]=Q,this}setY(J,Q){if(this.normalized)Q=this._normalize(Q);return this.data.array[J*this.data.stride+this.offset+1]=Q,this}setZ(J,Q){if(this.normalized)Q=this._normalize(Q);return this.data.array[J*this.data.stride+this.offset+2]=Q,this}setW(J,Q){if(this.normalized)Q=this._normalize(Q);return this.data.array[J*this.data.stride+this.offset+3]=Q,this}getX(J){let Q=this.data.array[J*this.data.stride+this.offset];if(this.normalized)Q=this._denormalize(Q);return Q}getY(J){let Q=this.data.array[J*this.data.stride+this.offset+1];if(this.normalized)Q=this._denormalize(Q);return Q}getZ(J){let Q=this.data.array[J*this.data.stride+this.offset+2];if(this.normalized)Q=this._denormalize(Q);return Q}getW(J){let Q=this.data.array[J*this.data.stride+this.offset+3];if(this.normalized)Q=this._denormalize(Q);return Q}setXY(J,Q,$){if(J=J*this.data.stride+this.offset,this.normalized)Q=this._normalize(Q),$=this._normalize($);return this.data.array[J+0]=Q,this.data.array[J+1]=$,this}setXYZ(J,Q,$,W){if(J=J*this.data.stride+this.offset,this.normalized)Q=this._normalize(Q),$=this._normalize($),W=this._normalize(W);return this.data.array[J+0]=Q,this.data.array[J+1]=$,this.data.array[J+2]=W,this}setXYZW(J,Q,$,W,Z){if(J=J*this.data.stride+this.offset,this.normalized)Q=this._normalize(Q),$=this._normalize($),W=this._normalize(W),Z=this._normalize(Z);return this.data.array[J+0]=Q,this.data.array[J+1]=$,this.data.array[J+2]=W,this.data.array[J+3]=Z,this}clone(J){if(J===void 0){$7("InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");let Q=[];for(let $=0;$<this.count;$++){let W=$*this.data.stride+this.offset;for(let Z=0;Z<this.itemSize;Z++)Q.push(this.data.array[W+Z])}return new nJ(new this.array.constructor(Q),this.itemSize,this.normalized)}else{if(J.interleavedBuffers===void 0)J.interleavedBuffers={};if(J.interleavedBuffers[this.data.uuid]===void 0)J.interleavedBuffers[this.data.uuid]=this.data.clone(J);return new f$(J.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}}toJSON(J){if(J===void 0){$7("InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");let Q=[];for(let $=0;$<this.count;$++){let W=$*this.data.stride+this.offset;for(let Z=0;Z<this.itemSize;Z++)Q.push(this.data.array[W+Z])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:Q,normalized:this.normalized}}else{if(J.interleavedBuffers===void 0)J.interleavedBuffers={};if(J.interleavedBuffers[this.data.uuid]===void 0)J.interleavedBuffers[this.data.uuid]=this.data.toJSON(J);return{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}}_denormalize(J){let Q=this._normalizationScale;return Q!==void 0?Math.max(J/Q,-1):C$(J,this.data.array)}_normalize(J){let Q=this._normalizationScale;return Q!==void 0?Math.round(J*Q):w$(J,this.data.array)}}var ZQ=new v,JX=new v,QX=new d0;class U9{constructor(J=new v(1,0,0),Q=0){this.isPlane=!0,this.normal=J,this.constant=Q}set(J,Q){return this.normal.copy(J),this.constant=Q,this}setComponents(J,Q,$,W){return this.normal.set(J,Q,$),this.constant=W,this}setFromNormalAndCoplanarPoint(J,Q){return this.normal.copy(J),this.constant=-Q.dot(this.normal),this}setFromCoplanarPoints(J,Q,$){let W=ZQ.subVectors($,Q).cross(JX.subVectors(J,Q)).normalize();return this.setFromNormalAndCoplanarPoint(W,J),this}copy(J){return this.normal.copy(J.normal),this.constant=J.constant,this}normalize(){let J=1/this.normal.length();return this.normal.multiplyScalar(J),this.constant*=J,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(J){return this.normal.dot(J)+this.constant}distanceToSphere(J){return this.distanceToPoint(J.center)-J.radius}projectPoint(J,Q){return Q.copy(J).addScaledVector(this.normal,-this.distanceToPoint(J))}intersectLine(J,Q,$=!0){let W=J.delta(ZQ),Z=this.normal.dot(W);if(Z===0){if(this.distanceToPoint(J.start)===0)return Q.copy(J.start);return null}let K=-(J.start.dot(this.normal)+this.constant)/Z;if($===!0&&(K<0||K>1))return null;return Q.copy(J.start).addScaledVector(W,K)}intersectsLine(J){let Q=this.distanceToPoint(J.start),$=this.distanceToPoint(J.end);return Q<0&&$>0||$<0&&Q>0}intersectsBox(J){return J.intersectsPlane(this)}intersectsSphere(J){return J.intersectsPlane(this)}coplanarPoint(J){return J.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(J,Q){let $=Q||QX.getNormalMatrix(J),W=this.coplanarPoint(ZQ).applyMatrix4(J),Z=this.normal.applyMatrix3($).normalize();return this.constant=-W.dot(Z),this}translate(J){return this.constant-=J.dot(this.normal),this}equals(J){return J.normal.equals(this.normal)&&J.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(J){return this.normal.fromArray(J.normal),this.constant=J.constant,this}}var $X=0;class sJ extends F9{constructor(){super();this.isMaterial=!0,Object.defineProperty(this,"id",{value:$X++}),this.uuid=H9(),this.name="",this.type="Material",this.blending=1,this.side=0,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=204,this.blendDst=205,this.blendEquation=100,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new g0(0,0,0),this.blendAlpha=0,this.depthFunc=3,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=519,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=7680,this.stencilZFail=7680,this.stencilZPass=7680,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(J){if(this._alphaTest>0!==J>0)this.version++;this._alphaTest=J}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(J){if(J===void 0)return;for(let Q in J){let $=J[Q];if($===void 0){w0(`Material: parameter '${Q}' has value of undefined.`);continue}let W=this[Q];if(W===void 0){w0(`Material: '${Q}' is not a property of THREE.${this.type}.`);continue}if(W&&W.isColor)W.set($);else if(W&&W.isVector2&&($&&$.isVector2)||W&&W.isEuler&&($&&$.isEuler)||W&&W.isVector3&&($&&$.isVector3))W.copy($);else this[Q]=$}}toJSON(J){let Q=J===void 0||typeof J==="string";if(Q)J={textures:{},images:{}};let $={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};if($.uuid=this.uuid,$.type=this.type,$.blending=this.blending,$.side=this.side,$.shadowSide=this.shadowSide,$.vertexColors=this.vertexColors,$.opacity=this.opacity,$.transparent=this.transparent,$.blendSrc=this.blendSrc,$.blendDst=this.blendDst,$.blendEquation=this.blendEquation,$.blendSrcAlpha=this.blendSrcAlpha,$.blendDstAlpha=this.blendDstAlpha,$.blendEquationAlpha=this.blendEquationAlpha,$.blendColor=this.blendColor.getHex(),$.blendAlpha=this.blendAlpha,$.depthFunc=this.depthFunc,$.depthTest=this.depthTest,$.depthWrite=this.depthWrite,$.colorWrite=this.colorWrite,$.clipIntersection=this.clipIntersection,$.clipShadows=this.clipShadows,$.stencilWriteMask=this.stencilWriteMask,$.stencilFunc=this.stencilFunc,$.stencilRef=this.stencilRef,$.stencilFuncMask=this.stencilFuncMask,$.stencilFail=this.stencilFail,$.stencilZFail=this.stencilZFail,$.stencilZPass=this.stencilZPass,$.stencilWrite=this.stencilWrite,$.polygonOffset=this.polygonOffset,$.polygonOffsetFactor=this.polygonOffsetFactor,$.polygonOffsetUnits=this.polygonOffsetUnits,$.dithering=this.dithering,$.alphaTest=this.alphaTest,$.alphaHash=this.alphaHash,$.alphaToCoverage=this.alphaToCoverage,$.premultipliedAlpha=this.premultipliedAlpha,$.forceSinglePass=this.forceSinglePass,$.allowOverride=this.allowOverride,$.visible=this.visible,$.toneMapped=this.toneMapped,$.name=this.name,this.color&&this.color.isColor)$.color=this.color.getHex();if(this.roughness!==void 0)$.roughness=this.roughness;if(this.metalness!==void 0)$.metalness=this.metalness;if(this.sheen!==void 0)$.sheen=this.sheen;if(this.sheenColor&&this.sheenColor.isColor)$.sheenColor=this.sheenColor.getHex();if(this.sheenRoughness!==void 0)$.sheenRoughness=this.sheenRoughness;if(this.emissive&&this.emissive.isColor)$.emissive=this.emissive.getHex();if(this.emissiveIntensity!==void 0)$.emissiveIntensity=this.emissiveIntensity;if(this.specular&&this.specular.isColor)$.specular=this.specular.getHex();if(this.specularIntensity!==void 0)$.specularIntensity=this.specularIntensity;if(this.specularColor&&this.specularColor.isColor)$.specularColor=this.specularColor.getHex();if(this.shininess!==void 0)$.shininess=this.shininess;if(this.clearcoat!==void 0)$.clearcoat=this.clearcoat;if(this.clearcoatRoughness!==void 0)$.clearcoatRoughness=this.clearcoatRoughness;if(this.diffuseRoughness!==void 0)$.diffuseRoughness=this.diffuseRoughness;if(this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture)$.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(J).uuid;if(this.clearcoatMap&&this.clearcoatMap.isTexture)$.clearcoatMap=this.clearcoatMap.toJSON(J).uuid;if(this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture)$.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(J).uuid;if(this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture)$.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(J).uuid,$.clearcoatNormalScale=this.clearcoatNormalScale.toArray();if(this.sheenColorMap&&this.sheenColorMap.isTexture)$.sheenColorMap=this.sheenColorMap.toJSON(J).uuid;if(this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture)$.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(J).uuid;if(this.dispersion!==void 0)$.dispersion=this.dispersion;if(this.retroreflectivity!==void 0)$.retroreflectivity=this.retroreflectivity;if(this.iridescence!==void 0)$.iridescence=this.iridescence;if(this.iridescenceIOR!==void 0)$.iridescenceIOR=this.iridescenceIOR;if(this.iridescenceThicknessMinimum!==void 0)$.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum;if(this.iridescenceThicknessMaximum!==void 0)$.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum;if(this.iridescenceMap&&this.iridescenceMap.isTexture)$.iridescenceMap=this.iridescenceMap.toJSON(J).uuid;if(this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture)$.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(J).uuid;if(this.anisotropy!==void 0)$.anisotropy=this.anisotropy;if(this.anisotropyRotation!==void 0)$.anisotropyRotation=this.anisotropyRotation;if(this.anisotropyMap&&this.anisotropyMap.isTexture)$.anisotropyMap=this.anisotropyMap.toJSON(J).uuid;if(this.map&&this.map.isTexture)$.map=this.map.toJSON(J).uuid;if(this.matcap&&this.matcap.isTexture)$.matcap=this.matcap.toJSON(J).uuid;if(this.alphaMap&&this.alphaMap.isTexture)$.alphaMap=this.alphaMap.toJSON(J).uuid;if(this.lightMap&&this.lightMap.isTexture)$.lightMap=this.lightMap.toJSON(J).uuid,$.lightMapIntensity=this.lightMapIntensity;if(this.aoMap&&this.aoMap.isTexture)$.aoMap=this.aoMap.toJSON(J).uuid,$.aoMapIntensity=this.aoMapIntensity;if(this.bumpMap&&this.bumpMap.isTexture)$.bumpMap=this.bumpMap.toJSON(J).uuid,$.bumpScale=this.bumpScale;if(this.normalMap&&this.normalMap.isTexture)$.normalMap=this.normalMap.toJSON(J).uuid,$.normalMapType=this.normalMapType,$.normalScale=this.normalScale.toArray();if(this.displacementMap&&this.displacementMap.isTexture)$.displacementMap=this.displacementMap.toJSON(J).uuid,$.displacementScale=this.displacementScale,$.displacementBias=this.displacementBias;if(this.roughnessMap&&this.roughnessMap.isTexture)$.roughnessMap=this.roughnessMap.toJSON(J).uuid;if(this.metalnessMap&&this.metalnessMap.isTexture)$.metalnessMap=this.metalnessMap.toJSON(J).uuid;if(this.emissiveMap&&this.emissiveMap.isTexture)$.emissiveMap=this.emissiveMap.toJSON(J).uuid;if(this.specularMap&&this.specularMap.isTexture)$.specularMap=this.specularMap.toJSON(J).uuid;if(this.specularIntensityMap&&this.specularIntensityMap.isTexture)$.specularIntensityMap=this.specularIntensityMap.toJSON(J).uuid;if(this.specularColorMap&&this.specularColorMap.isTexture)$.specularColorMap=this.specularColorMap.toJSON(J).uuid;if(this.envMap&&this.envMap.isTexture){if($.envMap=this.envMap.toJSON(J).uuid,this.combine!==void 0)$.combine=this.combine}if(this.envMapRotation!==void 0)$.envMapRotation=this.envMapRotation.toArray();if(this.envMapIntensity!==void 0)$.envMapIntensity=this.envMapIntensity;if(this.reflectivity!==void 0)$.reflectivity=this.reflectivity;if(this.refractionRatio!==void 0)$.refractionRatio=this.refractionRatio;if(this.gradientMap&&this.gradientMap.isTexture)$.gradientMap=this.gradientMap.toJSON(J).uuid;if(this.transmission!==void 0)$.transmission=this.transmission;if(this.transmissionMap&&this.transmissionMap.isTexture)$.transmissionMap=this.transmissionMap.toJSON(J).uuid;if(this.thickness!==void 0)$.thickness=this.thickness;if(this.thicknessMap&&this.thicknessMap.isTexture)$.thicknessMap=this.thicknessMap.toJSON(J).uuid;if(this.attenuationDistance!==void 0)$.attenuationDistance=this.attenuationDistance;if(this.attenuationColor!==void 0)$.attenuationColor=this.attenuationColor.getHex();if(this.size!==void 0)$.size=this.size;if(this.sizeAttenuation!==void 0)$.sizeAttenuation=this.sizeAttenuation;if(Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0)$.clippingPlanes=this.clippingPlanes.map((Z)=>Z.toJSON());if(this.rotation!==void 0)$.rotation=this.rotation;if(this.depthPacking!==void 0)$.depthPacking=this.depthPacking;if(this.linewidth!==void 0)$.linewidth=this.linewidth;if(this.linecap!==void 0)$.linecap=this.linecap;if(this.linejoin!==void 0)$.linejoin=this.linejoin;if(this.dashSize!==void 0)$.dashSize=this.dashSize;if(this.gapSize!==void 0)$.gapSize=this.gapSize;if(this.scale!==void 0)$.scale=this.scale;if(this.wireframe!==void 0)$.wireframe=this.wireframe;if(this.wireframeLinewidth!==void 0)$.wireframeLinewidth=this.wireframeLinewidth;if(this.wireframeLinecap!==void 0)$.wireframeLinecap=this.wireframeLinecap;if(this.wireframeLinejoin!==void 0)$.wireframeLinejoin=this.wireframeLinejoin;if(this.flatShading!==void 0)$.flatShading=this.flatShading;if(this.fog!==void 0)$.fog=this.fog;if(Object.keys(this.userData).length>0)$.userData=this.userData;function W(Z){let K=[];for(let H in Z){let Y=Z[H];delete Y.metadata,K.push(Y)}return K}if(Q){let Z=W(J.textures),K=W(J.images);if(Z.length>0)$.textures=Z;if(K.length>0)$.images=K}return $}fromJSON(J,Q){if(J.uuid!==void 0)this.uuid=J.uuid;if(J.name!==void 0)this.name=J.name;if(J.color!==void 0&&this.color!==void 0)this.color.setHex(J.color);if(J.roughness!==void 0)this.roughness=J.roughness;if(J.metalness!==void 0)this.metalness=J.metalness;if(J.sheen!==void 0)this.sheen=J.sheen;if(J.sheenColor!==void 0)this.sheenColor=new g0().setHex(J.sheenColor);if(J.sheenRoughness!==void 0)this.sheenRoughness=J.sheenRoughness;if(J.emissive!==void 0&&this.emissive!==void 0)this.emissive.setHex(J.emissive);if(J.specular!==void 0&&this.specular!==void 0)this.specular.setHex(J.specular);if(J.specularIntensity!==void 0)this.specularIntensity=J.specularIntensity;if(J.specularColor!==void 0&&this.specularColor!==void 0)this.specularColor.setHex(J.specularColor);if(J.shininess!==void 0)this.shininess=J.shininess;if(J.clearcoat!==void 0)this.clearcoat=J.clearcoat;if(J.clearcoatRoughness!==void 0)this.clearcoatRoughness=J.clearcoatRoughness;if(J.diffuseRoughness!==void 0)this.diffuseRoughness=J.diffuseRoughness;if(J.dispersion!==void 0)this.dispersion=J.dispersion;if(J.retroreflectivity!==void 0)this.retroreflectivity=J.retroreflectivity;if(J.iridescence!==void 0)this.iridescence=J.iridescence;if(J.iridescenceIOR!==void 0)this.iridescenceIOR=J.iridescenceIOR;if(J.iridescenceThicknessMinimum!==void 0)this.iridescenceThicknessMinimum=J.iridescenceThicknessMinimum;if(J.iridescenceThicknessMaximum!==void 0)this.iridescenceThicknessMaximum=J.iridescenceThicknessMaximum;if(J.iridescenceThicknessRange!==void 0)this.iridescenceThicknessMinimum=J.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=J.iridescenceThicknessRange[1];if(J.transmission!==void 0)this.transmission=J.transmission;if(J.thickness!==void 0)this.thickness=J.thickness;if(J.attenuationDistance!==void 0)this.attenuationDistance=J.attenuationDistance;if(J.attenuationColor!==void 0&&this.attenuationColor!==void 0)this.attenuationColor.setHex(J.attenuationColor);if(J.anisotropy!==void 0)this.anisotropy=J.anisotropy;if(J.anisotropyRotation!==void 0)this.anisotropyRotation=J.anisotropyRotation;if(J.fog!==void 0)this.fog=J.fog;if(J.flatShading!==void 0)this.flatShading=J.flatShading;if(J.blending!==void 0)this.blending=J.blending;if(J.combine!==void 0)this.combine=J.combine;if(J.side!==void 0)this.side=J.side;if(J.shadowSide!==void 0)this.shadowSide=J.shadowSide;if(J.opacity!==void 0)this.opacity=J.opacity;if(J.transparent!==void 0)this.transparent=J.transparent;if(J.alphaTest!==void 0)this.alphaTest=J.alphaTest;if(J.alphaHash!==void 0)this.alphaHash=J.alphaHash;if(J.depthFunc!==void 0)this.depthFunc=J.depthFunc;if(J.depthTest!==void 0)this.depthTest=J.depthTest;if(J.depthWrite!==void 0)this.depthWrite=J.depthWrite;if(J.colorWrite!==void 0)this.colorWrite=J.colorWrite;if(J.clippingPlanes!==void 0)this.clippingPlanes=J.clippingPlanes.map(($)=>new U9().fromJSON($));if(J.clipIntersection!==void 0)this.clipIntersection=J.clipIntersection;if(J.clipShadows!==void 0)this.clipShadows=J.clipShadows;if(J.depthPacking!==void 0)this.depthPacking=J.depthPacking;if(J.blendSrc!==void 0)this.blendSrc=J.blendSrc;if(J.blendDst!==void 0)this.blendDst=J.blendDst;if(J.blendEquation!==void 0)this.blendEquation=J.blendEquation;if(J.blendSrcAlpha!==void 0)this.blendSrcAlpha=J.blendSrcAlpha;if(J.blendDstAlpha!==void 0)this.blendDstAlpha=J.blendDstAlpha;if(J.blendEquationAlpha!==void 0)this.blendEquationAlpha=J.blendEquationAlpha;if(J.blendColor!==void 0&&this.blendColor!==void 0)this.blendColor.setHex(J.blendColor);if(J.blendAlpha!==void 0)this.blendAlpha=J.blendAlpha;if(J.stencilWriteMask!==void 0)this.stencilWriteMask=J.stencilWriteMask;if(J.stencilFunc!==void 0)this.stencilFunc=J.stencilFunc;if(J.stencilRef!==void 0)this.stencilRef=J.stencilRef;if(J.stencilFuncMask!==void 0)this.stencilFuncMask=J.stencilFuncMask;if(J.stencilFail!==void 0)this.stencilFail=J.stencilFail;if(J.stencilZFail!==void 0)this.stencilZFail=J.stencilZFail;if(J.stencilZPass!==void 0)this.stencilZPass=J.stencilZPass;if(J.stencilWrite!==void 0)this.stencilWrite=J.stencilWrite;if(J.wireframe!==void 0)this.wireframe=J.wireframe;if(J.wireframeLinewidth!==void 0)this.wireframeLinewidth=J.wireframeLinewidth;if(J.wireframeLinecap!==void 0)this.wireframeLinecap=J.wireframeLinecap;if(J.wireframeLinejoin!==void 0)this.wireframeLinejoin=J.wireframeLinejoin;if(J.rotation!==void 0)this.rotation=J.rotation;if(J.linewidth!==void 0)this.linewidth=J.linewidth;if(J.linecap!==void 0)this.linecap=J.linecap;if(J.linejoin!==void 0)this.linejoin=J.linejoin;if(J.dashSize!==void 0)this.dashSize=J.dashSize;if(J.gapSize!==void 0)this.gapSize=J.gapSize;if(J.scale!==void 0)this.scale=J.scale;if(J.polygonOffset!==void 0)this.polygonOffset=J.polygonOffset;if(J.polygonOffsetFactor!==void 0)this.polygonOffsetFactor=J.polygonOffsetFactor;if(J.polygonOffsetUnits!==void 0)this.polygonOffsetUnits=J.polygonOffsetUnits;if(J.dithering!==void 0)this.dithering=J.dithering;if(J.alphaToCoverage!==void 0)this.alphaToCoverage=J.alphaToCoverage;if(J.premultipliedAlpha!==void 0)this.premultipliedAlpha=J.premultipliedAlpha;if(J.forceSinglePass!==void 0)this.forceSinglePass=J.forceSinglePass;if(J.allowOverride!==void 0)this.allowOverride=J.allowOverride;if(J.visible!==void 0)this.visible=J.visible;if(J.toneMapped!==void 0)this.toneMapped=J.toneMapped;if(J.userData!==void 0)this.userData=J.userData;if(J.vertexColors!==void 0)if(typeof J.vertexColors==="number")this.vertexColors=J.vertexColors>0;else this.vertexColors=J.vertexColors;if(J.size!==void 0)this.size=J.size;if(J.sizeAttenuation!==void 0)this.sizeAttenuation=J.sizeAttenuation;if(J.map!==void 0)this.map=Q[J.map]||null;if(J.matcap!==void 0)this.matcap=Q[J.matcap]||null;if(J.alphaMap!==void 0)this.alphaMap=Q[J.alphaMap]||null;if(J.bumpMap!==void 0)this.bumpMap=Q[J.bumpMap]||null;if(J.bumpScale!==void 0)this.bumpScale=J.bumpScale;if(J.normalMap!==void 0)this.normalMap=Q[J.normalMap]||null;if(J.normalMapType!==void 0)this.normalMapType=J.normalMapType;if(J.normalScale!==void 0){let $=J.normalScale;if(Array.isArray($)===!1)$=[$,$];this.normalScale=new X0().fromArray($)}if(J.displacementMap!==void 0)this.displacementMap=Q[J.displacementMap]||null;if(J.displacementScale!==void 0)this.displacementScale=J.displacementScale;if(J.displacementBias!==void 0)this.displacementBias=J.displacementBias;if(J.roughnessMap!==void 0)this.roughnessMap=Q[J.roughnessMap]||null;if(J.metalnessMap!==void 0)this.metalnessMap=Q[J.metalnessMap]||null;if(J.emissiveMap!==void 0)this.emissiveMap=Q[J.emissiveMap]||null;if(J.emissiveIntensity!==void 0)this.emissiveIntensity=J.emissiveIntensity;if(J.specularMap!==void 0)this.specularMap=Q[J.specularMap]||null;if(J.specularIntensityMap!==void 0)this.specularIntensityMap=Q[J.specularIntensityMap]||null;if(J.specularColorMap!==void 0)this.specularColorMap=Q[J.specularColorMap]||null;if(J.envMap!==void 0)this.envMap=Q[J.envMap]||null;if(J.envMapRotation!==void 0)this.envMapRotation.fromArray(J.envMapRotation);if(J.envMapIntensity!==void 0)this.envMapIntensity=J.envMapIntensity;if(J.reflectivity!==void 0)this.reflectivity=J.reflectivity;if(J.refractionRatio!==void 0)this.refractionRatio=J.refractionRatio;if(J.lightMap!==void 0)this.lightMap=Q[J.lightMap]||null;if(J.lightMapIntensity!==void 0)this.lightMapIntensity=J.lightMapIntensity;if(J.aoMap!==void 0)this.aoMap=Q[J.aoMap]||null;if(J.aoMapIntensity!==void 0)this.aoMapIntensity=J.aoMapIntensity;if(J.gradientMap!==void 0)this.gradientMap=Q[J.gradientMap]||null;if(J.clearcoatMap!==void 0)this.clearcoatMap=Q[J.clearcoatMap]||null;if(J.clearcoatRoughnessMap!==void 0)this.clearcoatRoughnessMap=Q[J.clearcoatRoughnessMap]||null;if(J.clearcoatNormalMap!==void 0)this.clearcoatNormalMap=Q[J.clearcoatNormalMap]||null;if(J.clearcoatNormalScale!==void 0)this.clearcoatNormalScale=new X0().fromArray(J.clearcoatNormalScale);if(J.diffuseRoughnessMap!==void 0)this.diffuseRoughnessMap=Q[J.diffuseRoughnessMap]||null;if(J.iridescenceMap!==void 0)this.iridescenceMap=Q[J.iridescenceMap]||null;if(J.iridescenceThicknessMap!==void 0)this.iridescenceThicknessMap=Q[J.iridescenceThicknessMap]||null;if(J.transmissionMap!==void 0)this.transmissionMap=Q[J.transmissionMap]||null;if(J.thicknessMap!==void 0)this.thicknessMap=Q[J.thicknessMap]||null;if(J.anisotropyMap!==void 0)this.anisotropyMap=Q[J.anisotropyMap]||null;if(J.sheenColorMap!==void 0)this.sheenColorMap=Q[J.sheenColorMap]||null;if(J.sheenRoughnessMap!==void 0)this.sheenRoughnessMap=Q[J.sheenRoughnessMap]||null;return this}clone(){return new this.constructor().copy(this)}copy(J){this.name=J.name,this.blending=J.blending,this.side=J.side,this.vertexColors=J.vertexColors,this.opacity=J.opacity,this.transparent=J.transparent,this.blendSrc=J.blendSrc,this.blendDst=J.blendDst,this.blendEquation=J.blendEquation,this.blendSrcAlpha=J.blendSrcAlpha,this.blendDstAlpha=J.blendDstAlpha,this.blendEquationAlpha=J.blendEquationAlpha,this.blendColor.copy(J.blendColor),this.blendAlpha=J.blendAlpha,this.depthFunc=J.depthFunc,this.depthTest=J.depthTest,this.depthWrite=J.depthWrite,this.stencilWriteMask=J.stencilWriteMask,this.stencilFunc=J.stencilFunc,this.stencilRef=J.stencilRef,this.stencilFuncMask=J.stencilFuncMask,this.stencilFail=J.stencilFail,this.stencilZFail=J.stencilZFail,this.stencilZPass=J.stencilZPass,this.stencilWrite=J.stencilWrite;let Q=J.clippingPlanes,$=null;if(Q!==null){let W=Q.length;$=new Array(W);for(let Z=0;Z!==W;++Z)$[Z]=Q[Z].clone()}return this.clippingPlanes=$,this.clipIntersection=J.clipIntersection,this.clipShadows=J.clipShadows,this.shadowSide=J.shadowSide,this.colorWrite=J.colorWrite,this.precision=J.precision,this.polygonOffset=J.polygonOffset,this.polygonOffsetFactor=J.polygonOffsetFactor,this.polygonOffsetUnits=J.polygonOffsetUnits,this.dithering=J.dithering,this.alphaTest=J.alphaTest,this.alphaHash=J.alphaHash,this.alphaToCoverage=J.alphaToCoverage,this.premultipliedAlpha=J.premultipliedAlpha,this.forceSinglePass=J.forceSinglePass,this.allowOverride=J.allowOverride,this.visible=J.visible,this.toneMapped=J.toneMapped,this.userData=JSON.parse(JSON.stringify(J.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(J){if(J===!0)this.version++}}var z9=new v,KQ=new v,v7=new v,f7=new v;class U8{constructor(J=new v,Q=new v(0,0,-1)){this.origin=J,this.direction=Q}set(J,Q){return this.origin.copy(J),this.direction.copy(Q),this}copy(J){return this.origin.copy(J.origin),this.direction.copy(J.direction),this}at(J,Q){return Q.copy(this.origin).addScaledVector(this.direction,J)}lookAt(J){return this.direction.copy(J).sub(this.origin).normalize(),this}recast(J){return this.origin.copy(this.at(J,z9)),this}closestPointToPoint(J,Q){Q.subVectors(J,this.origin);let $=Q.dot(this.direction);if($<0)return Q.copy(this.origin);return Q.copy(this.origin).addScaledVector(this.direction,$)}distanceToPoint(J){return Math.sqrt(this.distanceSqToPoint(J))}distanceSqToPoint(J){let Q=z9.subVectors(J,this.origin).dot(this.direction);if(Q<0)return this.origin.distanceToSquared(J);return z9.copy(this.origin).addScaledVector(this.direction,Q),z9.distanceToSquared(J)}distanceSqToSegment(J,Q,$,W){KQ.copy(J).add(Q).multiplyScalar(0.5),v7.copy(Q).sub(J).normalize(),f7.copy(this.origin).sub(KQ);let Z=J.distanceTo(Q)*0.5,K=-this.direction.dot(v7),H=f7.dot(this.direction),Y=-f7.dot(v7),X=f7.lengthSq(),U=Math.abs(1-K*K),G,E,N,q;if(U>0)if(G=K*Y-H,E=K*H-Y,q=Z*U,G>=0)if(E>=-q)if(E<=q){let R=1/U;G*=R,E*=R,N=G*(G+K*E+2*H)+E*(K*G+E+2*Y)+X}else E=Z,G=Math.max(0,-(K*E+H)),N=-G*G+E*(E+2*Y)+X;else E=-Z,G=Math.max(0,-(K*E+H)),N=-G*G+E*(E+2*Y)+X;else if(E<=-q)G=Math.max(0,-(-K*Z+H)),E=G>0?-Z:Math.min(Math.max(-Z,-Y),Z),N=-G*G+E*(E+2*Y)+X;else if(E<=q)G=0,E=Math.min(Math.max(-Z,-Y),Z),N=E*(E+2*Y)+X;else G=Math.max(0,-(K*Z+H)),E=G>0?Z:Math.min(Math.max(-Z,-Y),Z),N=-G*G+E*(E+2*Y)+X;else E=K>0?-Z:Z,G=Math.max(0,-(K*E+H)),N=-G*G+E*(E+2*Y)+X;if($)$.copy(this.origin).addScaledVector(this.direction,G);if(W)W.copy(KQ).addScaledVector(v7,E);return N}intersectSphere(J,Q){if(J.radius<0)return null;z9.subVectors(J.center,this.origin);let $=z9.dot(this.direction),W=z9.dot(z9)-$*$,Z=J.radius*J.radius;if(W>Z)return null;let K=Math.sqrt(Z-W),H=$-K,Y=$+K;if(Y<0)return null;if(H<0)return this.at(Y,Q);return this.at(H,Q)}intersectsSphere(J){if(J.radius<0)return!1;return this.distanceSqToPoint(J.center)<=J.radius*J.radius}distanceToPlane(J){let Q=J.normal.dot(this.direction);if(Q===0){if(J.distanceToPoint(this.origin)===0)return 0;return null}let $=-(this.origin.dot(J.normal)+J.constant)/Q;return $>=0?$:null}intersectPlane(J,Q){let $=this.distanceToPlane(J);if($===null)return null;return this.at($,Q)}intersectsPlane(J){let Q=J.distanceToPoint(this.origin);if(Q===0)return!0;if(J.normal.dot(this.direction)*Q<0)return!0;return!1}intersectBox(J,Q){let $,W,Z,K,H,Y,X=1/this.direction.x,U=1/this.direction.y,G=1/this.direction.z,E=this.origin;if(X>=0)$=(J.min.x-E.x)*X,W=(J.max.x-E.x)*X;else $=(J.max.x-E.x)*X,W=(J.min.x-E.x)*X;if(U>=0)Z=(J.min.y-E.y)*U,K=(J.max.y-E.y)*U;else Z=(J.max.y-E.y)*U,K=(J.min.y-E.y)*U;if($>K||Z>W)return null;if(Z>$||isNaN($))$=Z;if(K<W||isNaN(W))W=K;if(G>=0)H=(J.min.z-E.z)*G,Y=(J.max.z-E.z)*G;else H=(J.max.z-E.z)*G,Y=(J.min.z-E.z)*G;if($>Y||H>W)return null;if(H>$||$!==$)$=H;if(Y<W||W!==W)W=Y;if(W<0)return null;return this.at($>=0?$:W,Q)}intersectsBox(J){return this.intersectBox(J,z9)!==null}intersectTriangle(J,Q,$,W,Z){let K=this.origin,H=this.direction,Y=H.x,X=H.y,U=H.z,G=J.x-K.x,E=J.y-K.y,N=J.z-K.z,q=Q.x-K.x,R=Q.y-K.y,V=Q.z-K.z,F=$.x-K.x,D=$.y-K.y,I=$.z-K.z,z=Math.abs(Y),L=Math.abs(X),_=Math.abs(U),P,O,B,w,f,S,p,r,C,c,n,x;if(z>=L&&z>=_)if(B=Y,S=G,C=q,x=F,Y>=0)P=X,O=U,w=E,f=N,p=R,r=V,c=D,n=I;else P=U,O=X,w=N,f=E,p=V,r=R,c=I,n=D;else if(L>=_)if(B=X,S=E,C=R,x=D,X>=0)P=U,O=Y,w=N,f=G,p=V,r=q,c=I,n=F;else P=Y,O=U,w=G,f=N,p=q,r=V,c=F,n=I;else if(B=U,S=N,C=V,x=I,U>=0)P=Y,O=X,w=G,f=E,p=q,r=R,c=F,n=D;else P=X,O=Y,w=E,f=G,p=R,r=q,c=D,n=F;if(B===0)return null;let Z0=P/B,d=O/B,a=1/B,Q0=w-Z0*S,B0=f-d*S,i=p-Z0*C,$0=r-d*C,I0=c-Z0*x,y0=n-d*x,v0=I0*$0-y0*i,L0=Q0*y0-B0*I0,$J=i*B0-$0*Q0;if(W){if(v0<0||L0<0||$J<0)return null}else if((v0<0||L0<0||$J<0)&&(v0>0||L0>0||$J>0))return null;let i0=v0+L0+$J;if(i0===0)return null;let x0=a*(v0*S+L0*C+$J*x);if(i0>0?x0<0:x0>0)return null;return this.at(x0/i0,Z)}applyMatrix4(J){return this.origin.applyMatrix4(J),this.direction.transformDirection(J),this}equals(J){return J.origin.equals(this.origin)&&J.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}}class h$ extends sJ{constructor(J){super();this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new g0(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Z9,this.combine=0,this.reflectivity=1,this.refractionRatio=0.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(J)}copy(J){return super.copy(J),this.color.copy(J.color),this.map=J.map,this.lightMap=J.lightMap,this.lightMapIntensity=J.lightMapIntensity,this.aoMap=J.aoMap,this.aoMapIntensity=J.aoMapIntensity,this.specularMap=J.specularMap,this.alphaMap=J.alphaMap,this.envMap=J.envMap,this.envMapRotation.copy(J.envMapRotation),this.combine=J.combine,this.reflectivity=J.reflectivity,this.refractionRatio=J.refractionRatio,this.wireframe=J.wireframe,this.wireframeLinewidth=J.wireframeLinewidth,this.wireframeLinecap=J.wireframeLinecap,this.wireframeLinejoin=J.wireframeLinejoin,this.fog=J.fog,this}}var cW=new s0,t9=new U8,h7=new xJ,nW=new v,b7=new v,x7=new v,g7=new v,HQ=new v,p7=new v,sW=new v,m7=new v;class dJ extends OJ{constructor(J=new zJ,Q=new h$){super();this.isMesh=!0,this.type="Mesh",this.geometry=J,this.material=Q,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(J,Q){if(super.copy(J,Q),J.morphTargetInfluences!==void 0)this.morphTargetInfluences=J.morphTargetInfluences.slice();else this.morphTargetInfluences=void 0;if(J.morphTargetDictionary!==void 0)this.morphTargetDictionary=Object.assign({},J.morphTargetDictionary);else this.morphTargetDictionary=void 0;return this.material=Array.isArray(J.material)?J.material.slice():J.material,this.geometry=J.geometry,this}updateMorphTargets(){let Q=this.geometry.morphAttributes,$=Object.keys(Q);if($.length>0){let W=Q[$[0]];if(W!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let Z=0,K=W.length;Z<K;Z++){let H=W[Z].name||String(Z);this.morphTargetInfluences.push(0),this.morphTargetDictionary[H]=Z}}}}getVertexPosition(J,Q){let $=this.geometry,W=$.attributes.position,Z=$.morphAttributes.position,K=$.morphTargetsRelative;Q.fromBufferAttribute(W,J);let H=this.morphTargetInfluences;if(Z&&H){p7.set(0,0,0);for(let Y=0,X=Z.length;Y<X;Y++){let U=H[Y],G=Z[Y];if(U===0)continue;if(HQ.fromBufferAttribute(G,J),K)p7.addScaledVector(HQ,U);else p7.addScaledVector(HQ.sub(Q),U)}Q.add(p7)}return Q}intersectsFrustum(J){return J.intersectsObject(this)}raycast(J,Q){let $=this.geometry,W=this.material,Z=this.matrixWorld;if(W===void 0)return;if($.boundingSphere===null)$.computeBoundingSphere();if(h7.copy($.boundingSphere),h7.applyMatrix4(Z),t9.copy(J.ray).recast(J.near),h7.containsPoint(t9.origin)===!1){if(t9.intersectSphere(h7,nW)===null)return;if(t9.origin.distanceToSquared(nW)>(J.far-J.near)**2)return}if(cW.copy(Z).invert(),t9.copy(J.ray).applyMatrix4(cW),$.boundingBox!==null){if(t9.intersectsBox($.boundingBox)===!1)return}this._computeIntersections(J,Q,t9)}_computeIntersections(J,Q,$){let W,Z=this.geometry,K=this.material,H=Z.index,Y=Z.attributes.position,X=Z.attributes.uv,U=Z.attributes.uv1,G=Z.attributes.normal,E=Z.groups,N=Z.drawRange;if(H!==null)if(Array.isArray(K))for(let q=0,R=E.length;q<R;q++){let V=E[q],F=K[V.materialIndex],D=Math.max(V.start,N.start),I=Math.min(H.count,Math.min(V.start+V.count,N.start+N.count));for(let z=D,L=I;z<L;z+=3){let _=H.getX(z),P=H.getX(z+1),O=H.getX(z+2);if(W=l7(this,F,J,$,X,U,G,_,P,O),W)W.faceIndex=Math.floor(z/3),W.face.materialIndex=V.materialIndex,Q.push(W)}}else{let q=Math.max(0,N.start),R=Math.min(H.count,N.start+N.count);for(let V=q,F=R;V<F;V+=3){let D=H.getX(V),I=H.getX(V+1),z=H.getX(V+2);if(W=l7(this,K,J,$,X,U,G,D,I,z),W)W.faceIndex=Math.floor(V/3),Q.push(W)}}else if(Y!==void 0)if(Array.isArray(K))for(let q=0,R=E.length;q<R;q++){let V=E[q],F=K[V.materialIndex],D=Math.max(V.start,N.start),I=Math.min(Y.count,Math.min(V.start+V.count,N.start+N.count));for(let z=D,L=I;z<L;z+=3){let _=z,P=z+1,O=z+2;if(W=l7(this,F,J,$,X,U,G,_,P,O),W)W.faceIndex=Math.floor(z/3),W.face.materialIndex=V.materialIndex,Q.push(W)}}else{let q=Math.max(0,N.start),R=Math.min(Y.count,N.start+N.count);for(let V=q,F=R;V<F;V+=3){let D=V,I=V+1,z=V+2;if(W=l7(this,K,J,$,X,U,G,D,I,z),W)W.faceIndex=Math.floor(V/3),Q.push(W)}}}}function WX(J,Q,$,W,Z,K,H,Y){let X;if(Q.side===1)X=W.intersectTriangle(H,K,Z,!0,Y);else X=W.intersectTriangle(Z,K,H,Q.side===0,Y);if(X===null)return null;m7.copy(Y),m7.applyMatrix4(J.matrixWorld);let U=$.ray.origin.distanceTo(m7);if(U<$.near||U>$.far)return null;return{distance:U,point:m7.clone(),object:J}}function l7(J,Q,$,W,Z,K,H,Y,X,U){J.getVertexPosition(Y,b7),J.getVertexPosition(X,x7),J.getVertexPosition(U,g7);let G=WX(J,Q,$,W,b7,x7,g7,sW);if(G){let E=new v;if(aJ.getBarycoord(sW,b7,x7,g7,E),Z)G.uv=aJ.getInterpolatedAttribute(Z,Y,X,U,E,new X0);if(K)G.uv1=aJ.getInterpolatedAttribute(K,Y,X,U,E,new X0);if(H){if(G.normal=aJ.getInterpolatedAttribute(H,Y,X,U,E,new v),G.normal.dot(W.direction)>0)G.normal.multiplyScalar(-1)}let N={a:Y,b:X,c:U,normal:new v,materialIndex:0};aJ.getNormal(b7,x7,g7,N.normal),G.face=N,G.barycoord=E}return G}var n8=new GJ,iW=new GJ,oW=new GJ,ZX=new GJ,aW=new s0,d7=new v,YQ=new xJ,rW=new s0,XQ=new U8;class yK extends dJ{constructor(J,Q){super(J,Q);this.isSkinnedMesh=!0,this.type="SkinnedMesh",this.bindMode="attached",this.bindMatrix=new s0,this.bindMatrixInverse=new s0,this.boundingBox=null,this.boundingSphere=null}computeBoundingBox(){let J=this.geometry;if(this.boundingBox===null)this.boundingBox=new mJ;this.boundingBox.makeEmpty();let Q=J.getAttribute("position");for(let $=0;$<Q.count;$++)this.getVertexPosition($,d7),this.boundingBox.expandByPoint(d7)}computeBoundingSphere(){let J=this.geometry;if(this.boundingSphere===null)this.boundingSphere=new xJ;this.boundingSphere.makeEmpty();let Q=J.getAttribute("position");for(let $=0;$<Q.count;$++)this.getVertexPosition($,d7),this.boundingSphere.expandByPoint(d7)}copy(J,Q){return super.copy(J,Q),this.bindMode=J.bindMode,this.bindMatrix.copy(J.bindMatrix),this.bindMatrixInverse.copy(J.bindMatrixInverse),this.skeleton=J.skeleton,this.boundingBox=J.boundingBox!==null?J.boundingBox.clone():null,this.boundingSphere=J.boundingSphere!==null?J.boundingSphere.clone():null,this}raycast(J,Q){let $=this.material,W=this.matrixWorld;if($===void 0)return;if(this.boundingSphere===null)this.computeBoundingSphere();if(YQ.copy(this.boundingSphere),YQ.applyMatrix4(W),J.ray.intersectsSphere(YQ)===!1)return;if(rW.copy(W).invert(),XQ.copy(J.ray).applyMatrix4(rW),this.boundingBox!==null){if(XQ.intersectsBox(this.boundingBox)===!1)return}this._computeIntersections(J,Q,XQ)}getVertexPosition(J,Q){return super.getVertexPosition(J,Q),this.applyBoneTransform(J,Q),Q}bind(J,Q){if(this.skeleton=J,Q===void 0)this.updateMatrixWorld(!0),this.skeleton.calculateInverses(),Q=this.matrixWorld;this.bindMatrix.copy(Q),this.bindMatrixInverse.copy(Q).invert()}pose(){this.skeleton.pose()}normalizeSkinWeights(){let J=new GJ,Q=this.geometry.attributes.skinWeight;for(let $=0,W=Q.count;$<W;$++){J.fromBufferAttribute(Q,$);let Z=1/J.manhattanLength();if(Z!==1/0)J.multiplyScalar(Z);else J.set(1,0,0,0);Q.setXYZW($,J.x,J.y,J.z,J.w)}}updateMatrixWorld(J){if(super.updateMatrixWorld(J),this.bindMode==="attached")this.bindMatrixInverse.copy(this.matrixWorld).invert();else if(this.bindMode==="detached")this.bindMatrixInverse.copy(this.bindMatrix).invert();else w0("SkinnedMesh: Unrecognized bindMode: "+this.bindMode)}applyBoneTransform(J,Q){let $=this.skeleton,W=this.geometry;if(iW.fromBufferAttribute(W.attributes.skinIndex,J),oW.fromBufferAttribute(W.attributes.skinWeight,J),Q.isVector4)n8.copy(Q),Q.set(0,0,0,0);else n8.set(Q.x,Q.y,Q.z,1),Q.set(0,0,0);n8.applyMatrix4(this.bindMatrix);for(let Z=0;Z<4;Z++){let K=oW.getComponent(Z);if(K!==0){let H=iW.getComponent(Z);aW.multiplyMatrices($.bones[H].matrixWorld,$.boneInverses[H]),Q.addScaledVector(ZX.copy(n8).applyMatrix4(aW),K)}}if(Q.isVector4)Q.w=n8.w;return Q.applyMatrix4(this.bindMatrixInverse)}}class b$ extends OJ{constructor(){super();this.isBone=!0,this.type="Bone"}}class b9 extends BJ{constructor(J=null,Q=1,$=1,W,Z,K,H,Y,X=1003,U=1003,G,E){super(null,K,H,Y,X,U,W,Z,G,E);this.isDataTexture=!0,this.image={data:J,width:Q,height:$},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}}var tW=new s0,KX=new s0;class x${constructor(J=[],Q=[]){this.uuid=H9(),this.bones=J.slice(0),this.boneInverses=Q,this.boneMatrices=null,this.previousBoneMatrices=null,this.boneTexture=null,this.previousBoneTexture=null,this.init()}init(){let J=this.bones,Q=this.boneInverses;if(this.boneMatrices=new Float32Array(J.length*16),Q.length===0)this.calculateInverses();else if(J.length!==Q.length){w0("Skeleton: Number of inverse bone matrices does not match amount of bones."),this.boneInverses=[];for(let $=0,W=this.bones.length;$<W;$++)this.boneInverses.push(new s0)}}calculateInverses(){this.boneInverses.length=0;for(let J=0,Q=this.bones.length;J<Q;J++){let $=new s0;if(this.bones[J])$.copy(this.bones[J].matrixWorld).invert();this.boneInverses.push($)}}pose(){for(let J=0,Q=this.bones.length;J<Q;J++){let $=this.bones[J];if($)$.matrixWorld.copy(this.boneInverses[J]).invert()}for(let J=0,Q=this.bones.length;J<Q;J++){let $=this.bones[J];if($){if($.parent&&$.parent.isBone)$.matrix.copy($.parent.matrixWorld).invert(),$.matrix.multiply($.matrixWorld);else $.matrix.copy($.matrixWorld);$.matrix.decompose($.position,$.quaternion,$.scale)}}}update(){let J=this.bones,Q=this.boneInverses,$=this.boneMatrices,W=this.boneTexture;for(let Z=0,K=J.length;Z<K;Z++){let H=J[Z]?J[Z].matrixWorld:KX;tW.multiplyMatrices(H,Q[Z]),tW.toArray($,Z*16)}if(W!==null)W.needsUpdate=!0}clone(){return new x$(this.bones,this.boneInverses)}computeBoneTexture(){let J=Math.sqrt(this.bones.length*4);J=Math.ceil(J/4)*4,J=Math.max(J,4);let Q=new Float32Array(J*J*4);Q.set(this.boneMatrices);let $=new b9(Q,J,J,1023,1015);return $.needsUpdate=!0,this.boneMatrices=Q,this.boneTexture=$,this}getBoneByName(J){for(let Q=0,$=this.bones.length;Q<$;Q++){let W=this.bones[Q];if(W.name===J)return W}return}dispose(){if(this.boneTexture!==null)this.boneTexture.dispose(),this.boneTexture=null;if(this.previousBoneTexture!==null)this.previousBoneTexture.dispose(),this.previousBoneTexture=null}fromJSON(J,Q){this.uuid=J.uuid;for(let $=0,W=J.bones.length;$<W;$++){let Z=J.bones[$],K=Q[Z];if(K===void 0)w0("Skeleton: No bone found with UUID:",Z),K=new b$;this.bones.push(K),this.boneInverses.push(new s0().fromArray(J.boneInverses[$]))}return this.init(),this}toJSON(){let J={metadata:{version:4.7,type:"Skeleton",generator:"Skeleton.toJSON"},bones:[],boneInverses:[]};J.uuid=this.uuid;let Q=this.bones,$=this.boneInverses;for(let W=0,Z=Q.length;W<Z;W++){let K=Q[W];J.bones.push(K.uuid);let H=$[W];J.boneInverses.push(H.toArray())}return J}}class W6 extends nJ{constructor(J,Q,$,W=1){super(J,Q,$);this.isInstancedBufferAttribute=!0,this.meshPerAttribute=W}copy(J){return super.copy(J),this.meshPerAttribute=J.meshPerAttribute,this}toJSON(){let J=super.toJSON();return J.meshPerAttribute=this.meshPerAttribute,J.isInstancedBufferAttribute=!0,J}}var z8=new s0,eW=new s0,u7=[],JZ=new mJ,HX=new s0,s8=new dJ,i8=new xJ;class vK extends dJ{constructor(J,Q,$){super(J,Q);this.isInstancedMesh=!0,this.instanceMatrix=new W6(new Float32Array($*16),16),this.instanceColor=null,this.morphTexture=null,this.count=$,this.boundingBox=null,this.boundingSphere=null;for(let W=0;W<$;W++)this.setMatrixAt(W,HX)}computeBoundingBox(){let J=this.geometry,Q=this.count;if(this.boundingBox===null)this.boundingBox=new mJ;if(J.boundingBox===null)J.computeBoundingBox();this.boundingBox.makeEmpty();for(let $=0;$<Q;$++)this.getMatrixAt($,z8),JZ.copy(J.boundingBox).applyMatrix4(z8),this.boundingBox.union(JZ)}computeBoundingSphere(){let J=this.geometry,Q=this.count;if(this.boundingSphere===null)this.boundingSphere=new xJ;if(J.boundingSphere===null)J.computeBoundingSphere();this.boundingSphere.makeEmpty();for(let $=0;$<Q;$++)this.getMatrixAt($,z8),i8.copy(J.boundingSphere).applyMatrix4(z8),this.boundingSphere.union(i8)}copy(J,Q){return super.copy(J,Q),this.instanceMatrix.copy(J.instanceMatrix),this.morphTexture=J.morphTexture!==null?J.morphTexture.clone():null,this.instanceColor=J.instanceColor!==null?J.instanceColor.clone():null,this.count=J.count,this.boundingBox=J.boundingBox!==null?J.boundingBox.clone():null,this.boundingSphere=J.boundingSphere!==null?J.boundingSphere.clone():null,this}getColorAt(J,Q){if(this.instanceColor===null)return Q.setRGB(1,1,1);else return Q.fromArray(this.instanceColor.array,J*3)}getMatrixAt(J,Q){return Q.fromArray(this.instanceMatrix.array,J*16)}getMorphAt(J,Q){let $=Q.morphTargetInfluences,W=this.morphTexture.source.data.data,Z=$.length+1,K=J*Z+1;for(let H=0;H<$.length;H++)$[H]=W[K+H]}raycast(J,Q){let $=this.matrixWorld,W=this.count;if(s8.geometry=this.geometry,s8.material=this.material,s8.material===void 0)return;if(this.boundingSphere===null)this.computeBoundingSphere();if(i8.copy(this.boundingSphere),i8.applyMatrix4($),J.ray.intersectsSphere(i8)===!1)return;for(let Z=0;Z<W;Z++){this.getMatrixAt(Z,z8),eW.multiplyMatrices($,z8),s8.matrixWorld=eW,s8.raycast(J,u7);for(let K=0,H=u7.length;K<H;K++){let Y=u7[K];Y.instanceId=Z,Y.object=this,Q.push(Y)}u7.length=0}}setColorAt(J,Q){if(this.instanceColor===null)this.instanceColor=new W6(new Float32Array(this.instanceMatrix.count*3).fill(1),3);return Q.toArray(this.instanceColor.array,J*3),this}setMatrixAt(J,Q){return Q.toArray(this.instanceMatrix.array,J*16),this}setMorphAt(J,Q){let $=Q.morphTargetInfluences,W=$.length+1;if(this.morphTexture===null)this.morphTexture=new b9(new Float32Array(W*this.count),W,this.count,1028,1015);let Z=this.morphTexture.source.data.data,K=0;for(let X=0;X<$.length;X++)K+=$[X];let H=this.geometry.morphTargetsRelative?1:1-K,Y=W*J;return Z[Y]=H,Z.set($,Y+1),this}updateMorphTargets(){}dispose(){if(super.dispose(),this.instanceMatrix.dispose(),this.instanceColor!==null)this.instanceColor.dispose();if(this.morphTexture!==null)this.morphTexture.dispose(),this.morphTexture=null}}var e9=new xJ,YX=new X0(0.5,0.5),c7=new v;class x9{constructor(J=new U9,Q=new U9,$=new U9,W=new U9,Z=new U9,K=new U9){this.planes=[J,Q,$,W,Z,K]}set(J,Q,$,W,Z,K){let H=this.planes;return H[0].copy(J),H[1].copy(Q),H[2].copy($),H[3].copy(W),H[4].copy(Z),H[5].copy(K),this}copy(J){let Q=this.planes;for(let $=0;$<6;$++)Q[$].copy(J.planes[$]);return this}setFromProjectionMatrix(J,Q=2000,$=!1){let W=this.planes,Z=J.elements,K=Z[0],H=Z[1],Y=Z[2],X=Z[3],U=Z[4],G=Z[5],E=Z[6],N=Z[7],q=Z[8],R=Z[9],V=Z[10],F=Z[11],D=Z[12],I=Z[13],z=Z[14],L=Z[15];if(W[0].setComponents(X-K,N-U,F-q,L-D).normalize(),W[1].setComponents(X+K,N+U,F+q,L+D).normalize(),W[2].setComponents(X+H,N+G,F+R,L+I).normalize(),W[3].setComponents(X-H,N-G,F-R,L-I).normalize(),$)W[4].setComponents(Y,E,V,z).normalize(),W[5].setComponents(X-Y,N-E,F-V,L-z).normalize();else if(W[4].setComponents(X-Y,N-E,F-V,L-z).normalize(),Q===2000)W[5].setComponents(X+Y,N+E,F+V,L+z).normalize();else if(Q===2001)W[5].setComponents(Y,E,V,z).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+Q);return this}intersectsObject(J){if(J.boundingSphere!==void 0){if(J.boundingSphere===null)J.computeBoundingSphere();e9.copy(J.boundingSphere).applyMatrix4(J.matrixWorld)}else{let Q=J.geometry;if(Q.boundingSphere===null)Q.computeBoundingSphere();e9.copy(Q.boundingSphere).applyMatrix4(J.matrixWorld)}return this.intersectsSphere(e9)}intersectsSprite(J){e9.center.set(0,0,0);let Q=YX.distanceTo(J.center);return e9.radius=0.7071067811865476+Q,e9.applyMatrix4(J.matrixWorld),this.intersectsSphere(e9)}intersectsSphere(J){let Q=this.planes,$=J.center,W=-J.radius;for(let Z=0;Z<6;Z++)if(Q[Z].distanceToPoint($)<W)return!1;return!0}intersectsBox(J){let Q=this.planes;for(let $=0;$<6;$++){let W=Q[$];if(c7.x=W.normal.x>0?J.max.x:J.min.x,c7.y=W.normal.y>0?J.max.y:J.min.y,c7.z=W.normal.z>0?J.max.z:J.min.z,W.distanceToPoint(c7)<0)return!1}return!0}containsPoint(J){let Q=this.planes;for(let $=0;$<6;$++)if(Q[$].distanceToPoint(J)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}}var QZ=new s0;class F7{constructor(){this.coordinateSystem=2000,this._frustums=[],this._count=0}setFromArrayCamera(J){let Q=J.cameras,$=this._frustums;for(let W=0;W<Q.length;W++){let Z=Q[W];if(QZ.multiplyMatrices(Z.projectionMatrix,Z.matrixWorldInverse),$[W]===void 0)$[W]=new x9;$[W].setFromProjectionMatrix(QZ,Z.coordinateSystem,Z.reversedDepth)}return this._count=Q.length,this}getFrustum(J){return this._frustums[J]}intersectsObject(J){let Q=this._frustums;for(let $=0;$<this._count;$++)if(Q[$].intersectsObject(J))return!0;return!1}intersectsSprite(J){let Q=this._frustums;for(let $=0;$<this._count;$++)if(Q[$].intersectsSprite(J))return!0;return!1}intersectsSphere(J){let Q=this._frustums;for(let $=0;$<this._count;$++)if(Q[$].intersectsSphere(J))return!0;return!1}intersectsBox(J){let Q=this._frustums;for(let $=0;$<this._count;$++)if(Q[$].intersectsBox(J))return!0;return!1}containsPoint(J){let Q=this._frustums;for(let $=0;$<this._count;$++)if(Q[$].containsPoint(J))return!0;return!1}copy(J){this.coordinateSystem=J.coordinateSystem;let Q=this._frustums,$=J._frustums;for(let W=0;W<J._count;W++){if(Q[W]===void 0)Q[W]=new x9;Q[W].copy($[W])}return this._count=J._count,this}clone(){return new F7().copy(this)}}function UQ(J,Q){return J-Q}function XX(J,Q){return J.z-Q.z}function UX(J,Q){return Q.z-J.z}class fK{constructor(){this.index=0,this.pool=[],this.list=[]}push(J,Q,$,W){let Z=this.pool,K=this.list;if(this.index>=Z.length)Z.push({start:-1,count:-1,z:-1,index:-1});let H=Z[this.index];K.push(H),this.index++,H.start=J,H.count=Q,H.z=$,H.index=W}reset(){this.list.length=0,this.index=0}}var gJ=new s0,GX=new g0(1,1,1),NX=new x9,EX=new F7,n7=new mJ,J8=new xJ,GQ=new v,$Z=new v,WZ=new v,qX=new v,NQ=new fK,vJ=new dJ,s7=[];function FX(J,Q,$=0){let W=Q.itemSize;if(J.isInterleavedBufferAttribute||J.array.constructor!==Q.array.constructor){let Z=J.count;for(let K=0;K<Z;K++)for(let H=0;H<W;H++)Q.setComponent(K+$,H,J.getComponent(K,H))}else Q.array.set(J.array,$*W);Q.needsUpdate=!0}function Y9(J,Q){if(J.constructor!==Q.constructor){let $=Math.min(J.length,Q.length);for(let W=0;W<$;W++)Q[W]=J[W]}else{let $=Math.min(J.length,Q.length);Q.set(new J.constructor(J.buffer,0,$))}}class hK extends dJ{constructor(J,Q,$=Q*2,W){super(new zJ,W);this.isBatchedMesh=!0,this.perObjectFrustumCulled=!0,this.sortObjects=!0,this.boundingBox=null,this.boundingSphere=null,this.customSort=null,this._instanceInfo=[],this._geometryInfo=[],this._availableInstanceIds=[],this._availableGeometryIds=[],this._nextIndexStart=0,this._nextVertexStart=0,this._geometryCount=0,this._visibilityChanged=!0,this._geometryInitialized=!1,this._maxInstanceCount=J,this._maxVertexCount=Q,this._maxIndexCount=$,this._multiDrawCounts=new Int32Array(J),this._multiDrawStarts=new Int32Array(J),this._multiDrawCount=0,this._multiDrawBytesPerElement=1,this._mergedDrawCounts=new Int32Array(J),this._mergedDrawStarts=new Int32Array(J),this._mergedDrawInstanceCounts=new Int32Array(J),this._mergedDrawCount=0,this._matricesTexture=null,this._indirectTexture=null,this._colorsTexture=null,this._previousMatricesTexture=null,this._initMatricesTexture(),this._initIndirectTexture()}get maxInstanceCount(){return this._maxInstanceCount}get instanceCount(){return this._instanceInfo.length-this._availableInstanceIds.length}get unusedVertexCount(){return this._maxVertexCount-this._nextVertexStart}get unusedIndexCount(){return this._maxIndexCount-this._nextIndexStart}_initMatricesTexture(){let J=Math.sqrt(this._maxInstanceCount*4);J=Math.ceil(J/4)*4,J=Math.max(J,4);let Q=new Float32Array(J*J*4),$=new b9(Q,J,J,1023,1015);this._matricesTexture=$}_initIndirectTexture(){let J=Math.sqrt(this._maxInstanceCount);J=Math.ceil(J);let Q=new Uint32Array(J*J),$=new b9(Q,J,J,1029,1014);this._indirectTexture=$}_initColorsTexture(){let J=Math.sqrt(this._maxInstanceCount);J=Math.ceil(J);let Q=new Float32Array(J*J*4).fill(1),$=new b9(Q,J,J,1023,1015);$.colorSpace=t0.workingColorSpace,this._colorsTexture=$}_initializeGeometry(J){let Q=this.geometry,$=this._maxVertexCount,W=this._maxIndexCount;if(this._geometryInitialized===!1){for(let Z in J.attributes){let K=J.getAttribute(Z),{array:H,itemSize:Y,normalized:X}=K,U=new H.constructor($*Y),G=new nJ(U,Y,X);Q.setAttribute(Z,G)}if(J.getIndex()!==null){let Z=$>65535?new Uint32Array(W):new Uint16Array(W);Q.setIndex(new nJ(Z,1))}this._geometryInitialized=!0}}_validateGeometry(J){let Q=this.geometry;if(Boolean(J.getIndex())!==Boolean(Q.getIndex()))throw new Error('THREE.BatchedMesh: All geometries must consistently have "index".');for(let $ in Q.attributes){if(!J.hasAttribute($))throw new Error(`THREE.BatchedMesh: Added geometry missing "${$}". All geometries must have consistent attributes.`);let W=J.getAttribute($),Z=Q.getAttribute($);if(W.itemSize!==Z.itemSize||W.normalized!==Z.normalized)throw new Error(`THREE.BatchedMesh: Added geometry attribute "${$}" has an inconsistent itemSize or normalized value.`)}}validateInstanceId(J){let Q=this._instanceInfo;if(J<0||J>=Q.length||Q[J].active===!1)throw new Error(`THREE.BatchedMesh: Invalid instanceId ${J}. Instance is either out of range or has been deleted.`)}validateGeometryId(J){let Q=this._geometryInfo;if(J<0||J>=Q.length||Q[J].active===!1)throw new Error(`THREE.BatchedMesh: Invalid geometryId ${J}. Geometry is either out of range or has been deleted.`)}setCustomSort(J){return this.customSort=J,this}computeBoundingBox(){if(this.boundingBox===null)this.boundingBox=new mJ;let J=this.boundingBox,Q=this._instanceInfo;J.makeEmpty();for(let $=0,W=Q.length;$<W;$++){if(Q[$].active===!1)continue;let Z=Q[$].geometryIndex;this.getMatrixAt($,gJ),this.getBoundingBoxAt(Z,n7).applyMatrix4(gJ),J.union(n7)}}computeBoundingSphere(){if(this.boundingSphere===null)this.boundingSphere=new xJ;let J=this.boundingSphere,Q=this._instanceInfo;J.makeEmpty();for(let $=0,W=Q.length;$<W;$++){if(Q[$].active===!1)continue;let Z=Q[$].geometryIndex;this.getMatrixAt($,gJ),this.getBoundingSphereAt(Z,J8).applyMatrix4(gJ),J.union(J8)}}addInstance(J){if(this._instanceInfo.length>=this.maxInstanceCount&&this._availableInstanceIds.length===0)throw new Error("THREE.BatchedMesh: Maximum item count reached.");let $={visible:!0,active:!0,geometryIndex:J},W=null;if(this._availableInstanceIds.length>0)this._availableInstanceIds.sort(UQ),W=this._availableInstanceIds.shift(),this._instanceInfo[W]=$;else W=this._instanceInfo.length,this._instanceInfo.push($);let Z=this._matricesTexture;gJ.identity().toArray(Z.image.data,W*16),Z.needsUpdate=!0;let K=this._colorsTexture;if(K)GX.toArray(K.image.data,W*4),K.needsUpdate=!0;return this._visibilityChanged=!0,W}addGeometry(J,Q=-1,$=-1){this._initializeGeometry(J),this._validateGeometry(J);let W={vertexStart:-1,vertexCount:-1,reservedVertexCount:-1,indexStart:-1,indexCount:-1,reservedIndexCount:-1,start:-1,count:-1,boundingBox:null,boundingSphere:null,active:!0},Z=this._geometryInfo;W.vertexStart=this._nextVertexStart,W.reservedVertexCount=Q===-1?J.getAttribute("position").count:Q;let K=J.getIndex();if(K!==null)W.indexStart=this._nextIndexStart,W.reservedIndexCount=$===-1?K.count:$;if(W.indexStart!==-1&&W.indexStart+W.reservedIndexCount>this._maxIndexCount||W.vertexStart+W.reservedVertexCount>this._maxVertexCount)throw new Error("THREE.BatchedMesh: Reserved space request exceeds the maximum buffer size.");let Y;if(this._availableGeometryIds.length>0)this._availableGeometryIds.sort(UQ),Y=this._availableGeometryIds.shift(),Z[Y]=W;else Y=this._geometryCount,this._geometryCount++,Z.push(W);return this.setGeometryAt(Y,J),this._nextIndexStart=W.indexStart+W.reservedIndexCount,this._nextVertexStart=W.vertexStart+W.reservedVertexCount,Y}setGeometryAt(J,Q){if(J>=this._geometryCount)throw new Error("THREE.BatchedMesh: Maximum geometry count reached.");this._validateGeometry(Q);let $=this.geometry,W=$.getIndex()!==null,Z=$.getIndex(),K=Q.getIndex(),H=this._geometryInfo[J];if(W&&K.count>H.reservedIndexCount||Q.attributes.position.count>H.reservedVertexCount)throw new Error("THREE.BatchedMesh: Reserved space not large enough for provided geometry.");let{vertexStart:Y,reservedVertexCount:X}=H;H.vertexCount=Q.getAttribute("position").count;for(let U in $.attributes){let G=Q.getAttribute(U),E=$.getAttribute(U);FX(G,E,Y);let N=G.itemSize;for(let q=G.count,R=X;q<R;q++){let V=Y+q;for(let F=0;F<N;F++)E.setComponent(V,F,0)}E.needsUpdate=!0,E.addUpdateRange(Y*N,X*N)}if(W){let{indexStart:U,reservedIndexCount:G}=H;H.indexCount=Q.getIndex().count;for(let E=0;E<K.count;E++)Z.setX(U+E,Y+K.getX(E));for(let E=K.count,N=G;E<N;E++)Z.setX(U+E,Y);Z.needsUpdate=!0,Z.addUpdateRange(U,H.reservedIndexCount)}if(H.start=W?H.indexStart:H.vertexStart,H.count=W?H.indexCount:H.vertexCount,H.boundingBox=null,Q.boundingBox!==null)H.boundingBox=Q.boundingBox.clone();if(H.boundingSphere=null,Q.boundingSphere!==null)H.boundingSphere=Q.boundingSphere.clone();return this._visibilityChanged=!0,J}deleteGeometry(J){let Q=this._geometryInfo;if(J>=Q.length||Q[J].active===!1)return this;let $=this._instanceInfo;for(let W=0,Z=$.length;W<Z;W++)if($[W].active&&$[W].geometryIndex===J)this.deleteInstance(W);return Q[J].active=!1,this._availableGeometryIds.push(J),this._visibilityChanged=!0,this}deleteInstance(J){return this.validateInstanceId(J),this._instanceInfo[J].active=!1,this._availableInstanceIds.push(J),this._visibilityChanged=!0,this}optimize(){let J=0,Q=0,$=this._geometryInfo,W=$.map((K,H)=>H).sort((K,H)=>{return $[K].vertexStart-$[H].vertexStart}),Z=this.geometry;for(let K=0,H=$.length;K<H;K++){let Y=W[K],X=$[Y];if(X.active===!1)continue;if(Z.index!==null){if(X.indexStart!==Q){let{indexStart:U,vertexStart:G,reservedIndexCount:E}=X,N=Z.index,q=N.array,R=J-G;for(let V=U;V<U+E;V++)q[V]=q[V]+R;N.array.copyWithin(Q,U,U+E),N.addUpdateRange(Q,E),N.needsUpdate=!0,X.indexStart=Q}Q+=X.reservedIndexCount}if(X.vertexStart!==J){let{vertexStart:U,reservedVertexCount:G}=X,E=Z.attributes;for(let N in E){let q=E[N],{array:R,itemSize:V}=q;R.copyWithin(J*V,U*V,(U+G)*V),q.addUpdateRange(J*V,G*V),q.needsUpdate=!0}X.vertexStart=J}J+=X.reservedVertexCount,X.start=Z.index?X.indexStart:X.vertexStart}return this._nextIndexStart=Q,this._nextVertexStart=J,this._visibilityChanged=!0,this}getBoundingBoxAt(J,Q){if(J>=this._geometryCount)return null;let $=this.geometry,W=this._geometryInfo[J];if(W.boundingBox===null){let Z=new mJ,K=$.index,H=$.attributes.position;for(let Y=W.start,X=W.start+W.count;Y<X;Y++){let U=Y;if(K)U=K.getX(U);Z.expandByPoint(GQ.fromBufferAttribute(H,U))}W.boundingBox=Z}return Q.copy(W.boundingBox),Q}getBoundingSphereAt(J,Q){if(J>=this._geometryCount)return null;let $=this.geometry,W=this._geometryInfo[J];if(W.boundingSphere===null){let Z=new xJ;this.getBoundingBoxAt(J,n7),n7.getCenter(Z.center);let K=$.index,H=$.attributes.position,Y=0;for(let X=W.start,U=W.start+W.count;X<U;X++){let G=X;if(K)G=K.getX(G);GQ.fromBufferAttribute(H,G),Y=Math.max(Y,Z.center.distanceToSquared(GQ))}Z.radius=Math.sqrt(Y),W.boundingSphere=Z}return Q.copy(W.boundingSphere),Q}setMatrixAt(J,Q){this.validateInstanceId(J);let $=this._matricesTexture,W=this._matricesTexture.image.data;return Q.toArray(W,J*16),$.needsUpdate=!0,this}getMatrixAt(J,Q){return this.validateInstanceId(J),Q.fromArray(this._matricesTexture.image.data,J*16)}setColorAt(J,Q){if(this.validateInstanceId(J),this._colorsTexture===null)this._initColorsTexture();return Q.toArray(this._colorsTexture.image.data,J*4),this._colorsTexture.needsUpdate=!0,this}getColorAt(J,Q){if(this.validateInstanceId(J),this._colorsTexture===null)if(Q.isVector4)return Q.set(1,1,1,1);else return Q.setRGB(1,1,1);else return Q.fromArray(this._colorsTexture.image.data,J*4)}setVisibleAt(J,Q){if(this.validateInstanceId(J),this._instanceInfo[J].visible===Q)return this;return this._instanceInfo[J].visible=Q,this._visibilityChanged=!0,this}getVisibleAt(J){return this.validateInstanceId(J),this._instanceInfo[J].visible}setGeometryIdAt(J,Q){return this.validateInstanceId(J),this.validateGeometryId(Q),this._instanceInfo[J].geometryIndex=Q,this._visibilityChanged=!0,this}getGeometryIdAt(J){return this.validateInstanceId(J),this._instanceInfo[J].geometryIndex}getGeometryRangeAt(J,Q={}){this.validateGeometryId(J);let $=this._geometryInfo[J];return Q.vertexStart=$.vertexStart,Q.vertexCount=$.vertexCount,Q.reservedVertexCount=$.reservedVertexCount,Q.indexStart=$.indexStart,Q.indexCount=$.indexCount,Q.reservedIndexCount=$.reservedIndexCount,Q.start=$.start,Q.count=$.count,Q}setInstanceCount(J){let Q=this._availableInstanceIds,$=this._instanceInfo;Q.sort(UQ);while(Q[Q.length-1]===$.length-1)$.pop(),Q.pop();if(J<$.length)throw new Error(`THREE.BatchedMesh: Instance ids outside the range ${J} are being used. Cannot shrink instance count.`);let W=new Int32Array(J),Z=new Int32Array(J);Y9(this._multiDrawCounts,W),Y9(this._multiDrawStarts,Z),this._multiDrawCounts=W,this._multiDrawStarts=Z;let K=new Int32Array(J),H=new Int32Array(J),Y=new Int32Array(J);Y9(this._mergedDrawCounts,K),Y9(this._mergedDrawStarts,H),Y9(this._mergedDrawInstanceCounts,Y),this._mergedDrawCounts=K,this._mergedDrawStarts=H,this._mergedDrawInstanceCounts=Y,this._maxInstanceCount=J;let X=this._indirectTexture,U=this._matricesTexture,G=this._colorsTexture;if(X.dispose(),this._initIndirectTexture(),Y9(X.image.data,this._indirectTexture.image.data),U.dispose(),this._initMatricesTexture(),Y9(U.image.data,this._matricesTexture.image.data),G)G.dispose(),this._initColorsTexture(),Y9(G.image.data,this._colorsTexture.image.data);if(this._previousMatricesTexture!==null)this._previousMatricesTexture.dispose(),this._previousMatricesTexture=null}setGeometrySize(J,Q){let $=[...this._geometryInfo].filter((H)=>H.active);if(Math.max(...$.map((H)=>H.vertexStart+H.reservedVertexCount))>J)throw new Error(`THREE.BatchedMesh: Geometry vertex values are being used outside the range ${J}. Cannot shrink further.`);if(this.geometry.index){if(Math.max(...$.map((Y)=>Y.indexStart+Y.reservedIndexCount))>Q)throw new Error(`THREE.BatchedMesh: Geometry index values are being used outside the range ${Q}. Cannot shrink further.`)}let Z=this.geometry;if(Z.dispose(),this._maxVertexCount=J,this._maxIndexCount=Q,this._geometryInitialized)this._geometryInitialized=!1,this.geometry=new zJ,this._initializeGeometry(Z);let K=this.geometry;if(Z.index)Y9(Z.index.array,K.index.array);for(let H in Z.attributes)Y9(Z.attributes[H].array,K.attributes[H].array);this._visibilityChanged=!0}raycast(J,Q){let $=this._instanceInfo,W=this._geometryInfo,Z=this.matrixWorld,K=this.geometry;if(vJ.material=this.material,vJ.geometry.index=K.index,vJ.geometry.attributes=K.attributes,vJ.geometry.boundingBox===null)vJ.geometry.boundingBox=new mJ;if(vJ.geometry.boundingSphere===null)vJ.geometry.boundingSphere=new xJ;for(let H=0,Y=$.length;H<Y;H++){if(!$[H].visible||!$[H].active)continue;let X=$[H].geometryIndex,U=W[X];vJ.geometry.setDrawRange(U.start,U.count),this.getMatrixAt(H,vJ.matrixWorld).premultiply(Z),this.getBoundingBoxAt(X,vJ.geometry.boundingBox),this.getBoundingSphereAt(X,vJ.geometry.boundingSphere),vJ.raycast(J,s7);for(let G=0,E=s7.length;G<E;G++){let N=s7[G];N.object=this,N.batchId=H,Q.push(N)}s7.length=0}vJ.material=null,vJ.geometry.index=null,vJ.geometry.attributes={},vJ.geometry.setDrawRange(0,1/0)}copy(J){if(super.copy(J),this.geometry=J.geometry.clone(),this.perObjectFrustumCulled=J.perObjectFrustumCulled,this.sortObjects=J.sortObjects,this.boundingBox=J.boundingBox!==null?J.boundingBox.clone():null,this.boundingSphere=J.boundingSphere!==null?J.boundingSphere.clone():null,this._geometryInfo=J._geometryInfo.map((Q)=>({...Q,boundingBox:Q.boundingBox!==null?Q.boundingBox.clone():null,boundingSphere:Q.boundingSphere!==null?Q.boundingSphere.clone():null})),this._instanceInfo=J._instanceInfo.map((Q)=>({...Q})),this._availableInstanceIds=J._availableInstanceIds.slice(),this._availableGeometryIds=J._availableGeometryIds.slice(),this._nextIndexStart=J._nextIndexStart,this._nextVertexStart=J._nextVertexStart,this._geometryCount=J._geometryCount,this._maxInstanceCount=J._maxInstanceCount,this._maxVertexCount=J._maxVertexCount,this._maxIndexCount=J._maxIndexCount,this._geometryInitialized=J._geometryInitialized,this._multiDrawCounts=J._multiDrawCounts.slice(),this._multiDrawStarts=J._multiDrawStarts.slice(),this._multiDrawBytesPerElement=J._multiDrawBytesPerElement,this._mergedDrawCounts=J._mergedDrawCounts.slice(),this._mergedDrawStarts=J._mergedDrawStarts.slice(),this._mergedDrawInstanceCounts=J._mergedDrawInstanceCounts.slice(),this._indirectTexture=J._indirectTexture.clone(),this._indirectTexture.image.data=this._indirectTexture.image.data.slice(),this._matricesTexture=J._matricesTexture.clone(),this._matricesTexture.image.data=this._matricesTexture.image.data.slice(),J._colorsTexture!==null)this._colorsTexture=J._colorsTexture.clone(),this._colorsTexture.image.data=this._colorsTexture.image.data.slice();else this._colorsTexture=null;return this}dispose(){if(super.dispose(),this.geometry.dispose(),this._matricesTexture.dispose(),this._matricesTexture=null,this._indirectTexture.dispose(),this._indirectTexture=null,this._colorsTexture!==null)this._colorsTexture.dispose(),this._colorsTexture=null;if(this._previousMatricesTexture!==null)this._previousMatricesTexture.dispose(),this._previousMatricesTexture=null}_updateDrawParameters(J,Q,$,W="multiDraw"){if(!this._visibilityChanged&&!this.perObjectFrustumCulled&&!this.sortObjects)return;let Z=Q.getIndex(),K=Z===null?1:Z.array.BYTES_PER_ELEMENT,H=1;if($.wireframe)H=2,K=Q.attributes.position.count>65535?4:2;let Y=this._instanceInfo,X=this._multiDrawStarts,U=this._multiDrawCounts,G=this._mergedDrawStarts,E=this._mergedDrawCounts,N=this._mergedDrawInstanceCounts,q=this._geometryInfo,R=this.perObjectFrustumCulled,V=this._indirectTexture,F=V.image.data,D=J.isArrayCamera?EX:NX;if(R)if(J.isArrayCamera)D.setFromArrayCamera(J);else gJ.multiplyMatrices(J.projectionMatrix,J.matrixWorldInverse).multiply(this.matrixWorld),D.setFromProjectionMatrix(gJ,J.coordinateSystem,J.reversedDepth);let I=0,z=0;if(this.sortObjects){gJ.copy(this.matrixWorld).invert(),$Z.setFromMatrixPosition(J.matrixWorld).applyMatrix4(gJ),WZ.set(0,0,-1).transformDirection(J.matrixWorld).transformDirection(gJ);for(let P=0,O=Y.length;P<O;P++)if(Y[P].visible&&Y[P].active){let B=Y[P].geometryIndex;this.getMatrixAt(P,gJ),this.getBoundingSphereAt(B,J8).applyMatrix4(gJ);let w=!1;if(R)w=!D.intersectsSphere(J8);if(!w){let f=q[B],S=qX.subVectors(J8.center,$Z).dot(WZ);NQ.push(f.start,f.count,S,P)}}let L=NQ.list,_=this.customSort;if(_===null)L.sort($.transparent?UX:XX);else _.call(this,L,J);for(let P=0,O=L.length;P<O;P++){let B=L[P],w=B.start*K*H,f=B.count*H;if(W==="merged")if(z>0&&G[z-1]===w&&E[z-1]===f)N[z-1]++;else G[z]=w,E[z]=f,N[z]=1,z++;else X[I]=w,U[I]=f;F[I]=B.index,I++}NQ.reset()}else for(let L=0,_=Y.length;L<_;L++)if(Y[L].visible&&Y[L].active){let P=Y[L].geometryIndex,O=!1;if(R)this.getMatrixAt(L,gJ),this.getBoundingSphereAt(P,J8).applyMatrix4(gJ),O=!D.intersectsSphere(J8);if(!O){let B=q[P],w=B.start*K*H,f=B.count*H;if(W==="merged")if(z>0&&G[z-1]===w&&E[z-1]===f)N[z-1]++;else G[z]=w,E[z]=f,N[z]=1,z++;else X[I]=w,U[I]=f;F[I]=L,I++}}V.needsUpdate=!0,this._multiDrawCount=I,this._mergedDrawCount=z,this._multiDrawBytesPerElement=K,this._visibilityChanged=!1}onBeforeRender(J,Q,$,W,Z){if(J.isWebGPURenderer===!0){if(this._visibilityChanged||this.perObjectFrustumCulled||this.sortObjects)this._indirectTexture.needsUpdate=!0}else this._updateDrawParameters($,W,Z)}onBeforeShadow(J,Q,$,W,Z,K){if(J.isWebGPURenderer!==!0)this._updateDrawParameters(W,Z,K)}}class g$ extends sJ{constructor(J){super();this.isLineBasicMaterial=!0,this.type="LineBasicMaterial",this.color=new g0(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(J)}copy(J){return super.copy(J),this.color.copy(J.color),this.map=J.map,this.linewidth=J.linewidth,this.linecap=J.linecap,this.linejoin=J.linejoin,this.fog=J.fog,this}}var Z6=new v,K6=new v,ZZ=new s0,o8=new U8,i7=new xJ,EQ=new v,KZ=new v;class V6 extends OJ{constructor(J=new zJ,Q=new g$){super();this.isLine=!0,this.type="Line",this.geometry=J,this.material=Q,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(J,Q){if(super.copy(J,Q),J.morphTargetInfluences!==void 0)this.morphTargetInfluences=J.morphTargetInfluences.slice();else this.morphTargetInfluences=void 0;if(J.morphTargetDictionary!==void 0)this.morphTargetDictionary=Object.assign({},J.morphTargetDictionary);else this.morphTargetDictionary=void 0;return this.material=Array.isArray(J.material)?J.material.slice():J.material,this.geometry=J.geometry,this}computeLineDistances(){let J=this.geometry;if(J.index===null){let Q=J.attributes.position,$=[0];for(let W=1,Z=Q.count;W<Z;W++)Z6.fromBufferAttribute(Q,W-1),K6.fromBufferAttribute(Q,W),$[W]=$[W-1],$[W]+=Z6.distanceTo(K6);J.setAttribute("lineDistance",new UJ($,1))}else w0("Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}intersectsFrustum(J){return J.intersectsObject(this)}raycast(J,Q){let $=this.geometry,W=this.matrixWorld,Z=J.params.Line.threshold,K=$.drawRange;if($.boundingSphere===null)$.computeBoundingSphere();if(i7.copy($.boundingSphere),i7.applyMatrix4(W),i7.radius+=Z,J.ray.intersectsSphere(i7)===!1)return;ZZ.copy(W).invert(),o8.copy(J.ray).applyMatrix4(ZZ);let H=Z/((this.scale.x+this.scale.y+this.scale.z)/3),Y=H*H,X=this.isLineSegments?2:1,U=$.index,E=$.attributes.position;if(U!==null){let N=Math.max(0,K.start),q=Math.min(U.count,K.start+K.count);for(let R=N,V=q-1;R<V;R+=X){let F=U.getX(R),D=U.getX(R+1),I=o7(this,J,o8,Y,F,D,R);if(I)Q.push(I)}if(this.isLineLoop){let R=U.getX(q-1),V=U.getX(N),F=o7(this,J,o8,Y,R,V,q-1);if(F)Q.push(F)}}else{let N=Math.max(0,K.start),q=Math.min(E.count,K.start+K.count);for(let R=N,V=q-1;R<V;R+=X){let F=o7(this,J,o8,Y,R,R+1,R);if(F)Q.push(F)}if(this.isLineLoop){let R=o7(this,J,o8,Y,q-1,N,q-1);if(R)Q.push(R)}}}updateMorphTargets(){let Q=this.geometry.morphAttributes,$=Object.keys(Q);if($.length>0){let W=Q[$[0]];if(W!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let Z=0,K=W.length;Z<K;Z++){let H=W[Z].name||String(Z);this.morphTargetInfluences.push(0),this.morphTargetDictionary[H]=Z}}}}}function o7(J,Q,$,W,Z,K,H){let Y=J.geometry.attributes.position;if(Z6.fromBufferAttribute(Y,Z),K6.fromBufferAttribute(Y,K),$.distanceSqToSegment(Z6,K6,EQ,KZ)>W)return;EQ.applyMatrix4(J.matrixWorld);let U=Q.ray.origin.distanceTo(EQ);if(U<Q.near||U>Q.far)return;return{distance:U,point:KZ.clone().applyMatrix4(J.matrixWorld),index:H,face:null,faceIndex:null,barycoord:null,object:J}}var HZ=new v,YZ=new v;class bK extends V6{constructor(J,Q){super(J,Q);this.isLineSegments=!0,this.type="LineSegments"}computeLineDistances(){let J=this.geometry;if(J.index===null){let Q=J.attributes.position,$=[];for(let W=0,Z=Q.count;W<Z;W+=2)HZ.fromBufferAttribute(Q,W),YZ.fromBufferAttribute(Q,W+1),$[W]=W===0?0:$[W-1],$[W+1]=$[W]+HZ.distanceTo(YZ);J.setAttribute("lineDistance",new UJ($,1))}else w0("LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}}class xK extends V6{constructor(J,Q){super(J,Q);this.isLineLoop=!0,this.type="LineLoop"}}class p$ extends sJ{constructor(J){super();this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new g0(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(J)}copy(J){return super.copy(J),this.color.copy(J.color),this.map=J.map,this.alphaMap=J.alphaMap,this.size=J.size,this.sizeAttenuation=J.sizeAttenuation,this.fog=J.fog,this}}var XZ=new s0,kQ=new U8,a7=new xJ,r7=new v;class gK extends OJ{constructor(J=new zJ,Q=new p$){super();this.isPoints=!0,this.type="Points",this.geometry=J,this.material=Q,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(J,Q){if(super.copy(J,Q),J.morphTargetInfluences!==void 0)this.morphTargetInfluences=J.morphTargetInfluences.slice();else this.morphTargetInfluences=void 0;if(J.morphTargetDictionary!==void 0)this.morphTargetDictionary=Object.assign({},J.morphTargetDictionary);else this.morphTargetDictionary=void 0;return this.material=Array.isArray(J.material)?J.material.slice():J.material,this.geometry=J.geometry,this}intersectsFrustum(J){return J.intersectsObject(this)}raycast(J,Q){let $=this.geometry,W=this.matrixWorld,Z=J.params.Points.threshold,K=$.drawRange;if($.boundingSphere===null)$.computeBoundingSphere();if(a7.copy($.boundingSphere),a7.applyMatrix4(W),a7.radius+=Z,J.ray.intersectsSphere(a7)===!1)return;XZ.copy(W).invert(),kQ.copy(J.ray).applyMatrix4(XZ);let H=Z/((this.scale.x+this.scale.y+this.scale.z)/3),Y=H*H,X=$.index,G=$.attributes.position;if(X!==null){let E=Math.max(0,K.start),N=Math.min(X.count,K.start+K.count);for(let q=E,R=N;q<R;q++){let V=X.getX(q);r7.fromBufferAttribute(G,V),UZ(r7,V,Y,W,J,Q,this)}}else{let E=Math.max(0,K.start),N=Math.min(G.count,K.start+K.count);for(let q=E,R=N;q<R;q++)r7.fromBufferAttribute(G,q),UZ(r7,q,Y,W,J,Q,this)}}updateMorphTargets(){let Q=this.geometry.morphAttributes,$=Object.keys(Q);if($.length>0){let W=Q[$[0]];if(W!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let Z=0,K=W.length;Z<K;Z++){let H=W[Z].name||String(Z);this.morphTargetInfluences.push(0),this.morphTargetDictionary[H]=Z}}}}}function UZ(J,Q,$,W,Z,K,H){let Y=kQ.distanceSqToPoint(J);if(Y<$){let X=new v;kQ.closestPointToPoint(J,X),X.applyMatrix4(W);let U=Z.ray.origin.distanceTo(X);if(U<Z.near||U>Z.far)return;K.push({distance:U,distanceToRay:Math.sqrt(Y),point:X,index:Q,face:null,faceIndex:null,barycoord:null,object:H})}}class m$ extends BJ{constructor(J=[],Q,$,W,Z,K,H,Y,X,U,G,E){super(null,K,H,Y,X,U,W,Z,G,E);this.isCompressedTexture=!0,this.image={width:Q,height:$},this.mipmaps=J,this.flipY=!1,this.generateMipmaps=!1}}class B6 extends BJ{constructor(J=[],Q=301,$,W,Z,K,H,Y,X,U){super(J,Q,$,W,Z,K,H,Y,X,U);this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(J){this.image=J}}class pK extends BJ{constructor(J,Q,$,W,Z,K,H,Y,X){super(J,Q,$,W,Z,K,H,Y,X);this.isCanvasTexture=!0,this.needsUpdate=!0}}class d9 extends BJ{constructor(J,Q,$=1014,W,Z,K,H=1003,Y=1003,X,U=1026,G=1){if(U!==1026&&U!==1027)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let E={width:J,height:Q,depth:G};super(E,W,Z,K,H,Y,U,$,X);this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(J){return super.copy(J),this.source=new N7(Object.assign({},J.image)),this.compareFunction=J.compareFunction,this}toJSON(J){let Q=super.toJSON(J);return Q.compareFunction=this.compareFunction,Q}}class z6 extends d9{constructor(J,Q=1014,$=301,W,Z,K=1003,H=1003,Y,X=1026){let U={width:J,height:J,depth:1},G=[U,U,U,U,U,U];super(J,J,Q,$,W,Z,K,H,Y,X);this.image=G,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(J){this.image=J}}class I6 extends BJ{constructor(J=null){super();this.sourceTexture=J,this.isExternalTexture=!0}copy(J){return super.copy(J),this.sourceTexture=J.sourceTexture,this}}class g8 extends zJ{constructor(J=1,Q=1,$=1,W=1,Z=1,K=1){super();this.type="BoxGeometry",this.parameters={width:J,height:Q,depth:$,widthSegments:W,heightSegments:Z,depthSegments:K};let H=this;W=Math.floor(W),Z=Math.floor(Z),K=Math.floor(K);let Y=[],X=[],U=[],G=[],E=0,N=0;q("z","y","x",-1,-1,$,Q,J,K,Z,0),q("z","y","x",1,-1,$,Q,-J,K,Z,1),q("x","z","y",1,1,J,$,Q,W,K,2),q("x","z","y",1,-1,J,$,-Q,W,K,3),q("x","y","z",1,-1,J,Q,$,W,Z,4),q("x","y","z",-1,-1,J,Q,-$,W,Z,5),this.setIndex(Y),this.setAttribute("position",new UJ(X,3)),this.setAttribute("normal",new UJ(U,3)),this.setAttribute("uv",new UJ(G,2));function q(R,V,F,D,I,z,L,_,P,O,B){let w=z/P,f=L/O,S=z/2,p=L/2,r=_/2,C=P+1,c=O+1,n=0,x=0,Z0=new v;for(let d=0;d<c;d++){let a=d*f-p;for(let Q0=0;Q0<C;Q0++){let B0=Q0*w-S;Z0[R]=B0*D,Z0[V]=a*I,Z0[F]=r,X.push(Z0.x,Z0.y,Z0.z),Z0[R]=0,Z0[V]=0,Z0[F]=_>0?1:-1,U.push(Z0.x,Z0.y,Z0.z),G.push(Q0/P),G.push(1-d/O),n+=1}}for(let d=0;d<O;d++)for(let a=0;a<P;a++){let Q0=E+a+C*d,B0=E+a+C*(d+1),i=E+(a+1)+C*(d+1),$0=E+(a+1)+C*d;Y.push(Q0,B0,$0),Y.push(B0,i,$0),x+=6}H.addGroup(N,x,B),N+=x,E+=n}}copy(J){return super.copy(J),this.parameters=Object.assign({},J.parameters),this}static fromJSON(J){return new g8(J.width,J.height,J.depth,J.widthSegments,J.heightSegments,J.depthSegments)}}class l$ extends zJ{constructor(J=1,Q=32,$=0,W=Math.PI*2){super();this.type="CircleGeometry",this.parameters={radius:J,segments:Q,thetaStart:$,thetaLength:W},Q=Math.max(3,Q);let Z=[],K=[],H=[],Y=[],X=new v,U=new X0;K.push(0,0,0),H.push(0,0,1),Y.push(0.5,0.5);for(let G=0,E=3;G<=Q;G++,E+=3){let N=$+G/Q*W;X.x=J*Math.cos(N),X.y=J*Math.sin(N),K.push(X.x,X.y,X.z),H.push(0,0,1),U.x=(K[E]/J+1)/2,U.y=(K[E+1]/J+1)/2,Y.push(U.x,U.y)}for(let G=1;G<=Q;G++)Z.push(G,G+1,0);this.setIndex(Z),this.setAttribute("position",new UJ(K,3)),this.setAttribute("normal",new UJ(H,3)),this.setAttribute("uv",new UJ(Y,2))}copy(J){return super.copy(J),this.parameters=Object.assign({},J.parameters),this}static fromJSON(J){return new l$(J.radius,J.segments,J.thetaStart,J.thetaLength)}}class A6 extends zJ{constructor(J=1,Q=1,$=1,W=32,Z=1,K=!1,H=0,Y=Math.PI*2){super();this.type="CylinderGeometry",this.parameters={radiusTop:J,radiusBottom:Q,height:$,radialSegments:W,heightSegments:Z,openEnded:K,thetaStart:H,thetaLength:Y};let X=this;W=Math.floor(W),Z=Math.floor(Z);let U=[],G=[],E=[],N=[],q=0,R=[],V=$/2,F=0;if(D(),K===!1){if(J>0)I(!0);if(Q>0)I(!1)}this.setIndex(U),this.setAttribute("position",new UJ(G,3)),this.setAttribute("normal",new UJ(E,3)),this.setAttribute("uv",new UJ(N,2));function D(){let z=new v,L=new v,_=0,P=(Q-J)/$;for(let O=0;O<=Z;O++){let B=[],w=O/Z,f=w*(Q-J)+J;for(let S=0;S<=W;S++){let p=S/W,r=p*Y+H,C=Math.sin(r),c=Math.cos(r);L.x=f*C,L.y=-w*$+V,L.z=f*c,G.push(L.x,L.y,L.z),z.set(C,P,c).normalize(),E.push(z.x,z.y,z.z),N.push(p,1-w),B.push(q++)}R.push(B)}for(let O=0;O<W;O++)for(let B=0;B<Z;B++){let w=R[B][O],f=R[B+1][O],S=R[B+1][O+1],p=R[B][O+1];if(J>0||B!==0)U.push(w,f,p),_+=3;if(Q>0||B!==Z-1)U.push(f,S,p),_+=3}X.addGroup(F,_,0),F+=_}function I(z){let L=q,_=new X0,P=new v,O=0,B=z===!0?J:Q,w=z===!0?1:-1;for(let S=1;S<=W;S++)G.push(0,V*w,0),E.push(0,w,0),N.push(0.5,0.5),q++;let f=q;for(let S=0;S<=W;S++){let r=S/W*Y+H,C=Math.cos(r),c=Math.sin(r);P.x=B*c,P.y=V*w,P.z=B*C,G.push(P.x,P.y,P.z),E.push(0,w,0),_.x=C*0.5+0.5,_.y=c*0.5*w+0.5,N.push(_.x,_.y),q++}for(let S=0;S<W;S++){let p=L+S,r=f+S;if(z===!0)U.push(r,r+1,p);else U.push(r+1,r,p);O+=3}X.addGroup(F,O,z===!0?1:2),F+=O}}copy(J){return super.copy(J),this.parameters=Object.assign({},J.parameters),this}static fromJSON(J){return new A6(J.radiusTop,J.radiusBottom,J.height,J.radialSegments,J.heightSegments,J.openEnded,J.thetaStart,J.thetaLength)}}class d$ extends A6{constructor(J=1,Q=1,$=32,W=1,Z=!1,K=0,H=Math.PI*2){super(0,J,Q,$,W,Z,K,H);this.type="ConeGeometry",this.parameters={radius:J,height:Q,radialSegments:$,heightSegments:W,openEnded:Z,thetaStart:K,thetaLength:H}}static fromJSON(J){return new d$(J.radius,J.height,J.radialSegments,J.heightSegments,J.openEnded,J.thetaStart,J.thetaLength)}}class eJ{constructor(){this.type="Curve",this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){w0("Curve: .getPoint() not implemented.")}getPointAt(J,Q){let $=this.getUtoTmapping(J);return this.getPoint($,Q)}getPoints(J=5){let Q=[];for(let $=0;$<=J;$++)Q.push(this.getPoint($/J));return Q}getSpacedPoints(J=5){let Q=[];for(let $=0;$<=J;$++)Q.push(this.getPointAt($/J));return Q}getLength(){let J=this.getLengths();return J[J.length-1]}getLengths(J=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===J+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let Q=[],$,W=this.getPoint(0),Z=0;Q.push(0);for(let K=1;K<=J;K++)$=this.getPoint(K/J),Z+=$.distanceTo(W),Q.push(Z),W=$;return this.cacheArcLengths=Q,Q}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(J,Q=null){let $=this.getLengths(),W=0,Z=$.length,K;if(Q)K=Q;else K=J*$[Z-1];let H=0,Y=Z-1,X;while(H<=Y)if(W=Math.floor(H+(Y-H)/2),X=$[W]-K,X<0)H=W+1;else if(X>0)Y=W-1;else{Y=W;break}if(W=Y,$[W]===K)return W/(Z-1);let U=$[W],E=$[W+1]-U,N=(K-U)/E;return(W+N)/(Z-1)}getTangent(J,Q){let W=J-0.0001,Z=J+0.0001;if(W<0)W=0;if(Z>1)Z=1;let K=this.getPoint(W),H=this.getPoint(Z),Y=Q||(K.isVector2?new X0:new v);return Y.copy(H).sub(K).normalize(),Y}getTangentAt(J,Q){let $=this.getUtoTmapping(J);return this.getTangent($,Q)}computeFrenetFrames(J,Q=!1){let $=new v,W=[],Z=[],K=[],H=new v,Y=new s0;for(let N=0;N<=J;N++){let q=N/J;W[N]=this.getTangentAt(q,new v)}Z[0]=new v,K[0]=new v;let X=Number.MAX_VALUE,U=Math.abs(W[0].x),G=Math.abs(W[0].y),E=Math.abs(W[0].z);if(U<=X)X=U,$.set(1,0,0);if(G<=X)X=G,$.set(0,1,0);if(E<=X)$.set(0,0,1);H.crossVectors(W[0],$).normalize(),Z[0].crossVectors(W[0],H),K[0].crossVectors(W[0],Z[0]);for(let N=1;N<=J;N++){if(Z[N]=Z[N-1].clone(),K[N]=K[N-1].clone(),H.crossVectors(W[N-1],W[N]),H.length()>Number.EPSILON){H.normalize();let q=Math.acos(m0(W[N-1].dot(W[N]),-1,1));Z[N].applyMatrix4(Y.makeRotationAxis(H,q))}K[N].crossVectors(W[N],Z[N])}if(Q===!0){let N=Math.acos(m0(Z[0].dot(Z[J]),-1,1));if(N/=J,W[0].dot(H.crossVectors(Z[0],Z[J]))>0)N=-N;for(let q=1;q<=J;q++)Z[q].applyMatrix4(Y.makeRotationAxis(W[q],N*q)),K[q].crossVectors(W[q],Z[q])}return{tangents:W,normals:Z,binormals:K}}clone(){return new this.constructor().copy(this)}copy(J){return this.arcLengthDivisions=J.arcLengthDivisions,this.cacheArcLengths=null,this}toJSON(){let J={metadata:{version:4.7,type:"Curve",generator:"Curve.toJSON"}};return J.arcLengthDivisions=this.arcLengthDivisions,J.type=this.type,J}fromJSON(J){return this.arcLengthDivisions=J.arcLengthDivisions,this.cacheArcLengths=null,this}}class D7 extends eJ{constructor(J=0,Q=0,$=1,W=1,Z=0,K=Math.PI*2,H=!1,Y=0){super();this.isEllipseCurve=!0,this.type="EllipseCurve",this.aX=J,this.aY=Q,this.xRadius=$,this.yRadius=W,this.aStartAngle=Z,this.aEndAngle=K,this.aClockwise=H,this.aRotation=Y}getPoint(J,Q=new X0){let $=Q,W=Math.PI*2,Z=this.aEndAngle-this.aStartAngle,K=Math.abs(Z)<Number.EPSILON;while(Z<0)Z+=W;while(Z>W)Z-=W;if(Z<Number.EPSILON)if(K)Z=0;else Z=W;if(this.aClockwise===!0&&!K)if(Z===W)Z=-W;else Z=Z-W;let H=this.aStartAngle+J*Z,Y=this.aX+this.xRadius*Math.cos(H),X=this.aY+this.yRadius*Math.sin(H);if(this.aRotation!==0){let U=Math.cos(this.aRotation),G=Math.sin(this.aRotation),E=Y-this.aX,N=X-this.aY;Y=E*U-N*G+this.aX,X=E*G+N*U+this.aY}return $.set(Y,X)}copy(J){return super.copy(J),this.aX=J.aX,this.aY=J.aY,this.xRadius=J.xRadius,this.yRadius=J.yRadius,this.aStartAngle=J.aStartAngle,this.aEndAngle=J.aEndAngle,this.aClockwise=J.aClockwise,this.aRotation=J.aRotation,this}toJSON(){let J=super.toJSON();return J.aX=this.aX,J.aY=this.aY,J.xRadius=this.xRadius,J.yRadius=this.yRadius,J.aStartAngle=this.aStartAngle,J.aEndAngle=this.aEndAngle,J.aClockwise=this.aClockwise,J.aRotation=this.aRotation,J}fromJSON(J){return super.fromJSON(J),this.aX=J.aX,this.aY=J.aY,this.xRadius=J.xRadius,this.yRadius=J.yRadius,this.aStartAngle=J.aStartAngle,this.aEndAngle=J.aEndAngle,this.aClockwise=J.aClockwise,this.aRotation=J.aRotation,this}}class u$ extends D7{constructor(J,Q,$,W,Z,K){super(J,Q,$,$,W,Z,K);this.isArcCurve=!0,this.type="ArcCurve"}}function c$(){let J=0,Q=0,$=0,W=0;function Z(K,H,Y,X){J=K,Q=Y,$=-3*K+3*H-2*Y-X,W=2*K-2*H+Y+X}return{initCatmullRom:function(K,H,Y,X,U){Z(H,Y,U*(Y-K),U*(X-H))},initNonuniformCatmullRom:function(K,H,Y,X,U,G,E){let N=(H-K)/U-(Y-K)/(U+G)+(Y-H)/G,q=(Y-H)/G-(X-H)/(G+E)+(X-Y)/E;N*=G,q*=G,Z(H,Y,N,q)},calc:function(K){let H=K*K,Y=H*K;return J+Q*K+$*H+W*Y}}}var GZ=new v,NZ=new v,qQ=new c$,FQ=new c$,DQ=new c$;class n$ extends eJ{constructor(J=[],Q=!1,$="centripetal",W=0.5){super();this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=J,this.closed=Q,this.curveType=$,this.tension=W}getPoint(J,Q=new v){let $=Q,W=this.points,Z=W.length,K=(Z-(this.closed?0:1))*J,H=Math.floor(K),Y=K-H;if(this.closed)H+=H>0?0:(Math.floor(Math.abs(H)/Z)+1)*Z;else if(Y===0&&H===Z-1)H=Z-2,Y=1;let X,U;if(this.closed||H>0)X=W[(H-1)%Z];else NZ.subVectors(W[0],W[1]).add(W[0]),X=NZ;let G=W[H%Z],E=W[(H+1)%Z];if(this.closed||H+2<Z)U=W[(H+2)%Z];else GZ.subVectors(W[Z-1],W[Z-2]).add(W[Z-1]),U=GZ;if(this.curveType==="centripetal"||this.curveType==="chordal"){let N=this.curveType==="chordal"?0.5:0.25,q=Math.pow(X.distanceToSquared(G),N),R=Math.pow(G.distanceToSquared(E),N),V=Math.pow(E.distanceToSquared(U),N);if(R<0.0001)R=1;if(q<0.0001)q=R;if(V<0.0001)V=R;qQ.initNonuniformCatmullRom(X.x,G.x,E.x,U.x,q,R,V),FQ.initNonuniformCatmullRom(X.y,G.y,E.y,U.y,q,R,V),DQ.initNonuniformCatmullRom(X.z,G.z,E.z,U.z,q,R,V)}else if(this.curveType==="catmullrom")qQ.initCatmullRom(X.x,G.x,E.x,U.x,this.tension),FQ.initCatmullRom(X.y,G.y,E.y,U.y,this.tension),DQ.initCatmullRom(X.z,G.z,E.z,U.z,this.tension);return $.set(qQ.calc(Y),FQ.calc(Y),DQ.calc(Y)),$}copy(J){super.copy(J),this.points=[];for(let Q=0,$=J.points.length;Q<$;Q++){let W=J.points[Q];this.points.push(W.clone())}return this.closed=J.closed,this.curveType=J.curveType,this.tension=J.tension,this}toJSON(){let J=super.toJSON();J.points=[];for(let Q=0,$=this.points.length;Q<$;Q++){let W=this.points[Q];J.points.push(W.toArray())}return J.closed=this.closed,J.curveType=this.curveType,J.tension=this.tension,J}fromJSON(J){super.fromJSON(J),this.points=[];for(let Q=0,$=J.points.length;Q<$;Q++){let W=J.points[Q];this.points.push(new v().fromArray(W))}return this.closed=J.closed,this.curveType=J.curveType,this.tension=J.tension,this}}function EZ(J,Q,$,W,Z){let K=(W-Q)*0.5,H=(Z-$)*0.5,Y=J*J,X=J*Y;return(2*$-2*W+K+H)*X+(-3*$+3*W-2*K-H)*Y+K*J+$}function DX(J,Q){let $=1-J;return $*$*Q}function OX(J,Q){return 2*(1-J)*J*Q}function RX(J,Q){return J*J*Q}function J7(J,Q,$,W){return DX(J,Q)+OX(J,$)+RX(J,W)}function MX(J,Q){let $=1-J;return $*$*$*Q}function kX(J,Q){let $=1-J;return 3*$*$*J*Q}function LX(J,Q){return 3*(1-J)*J*J*Q}function VX(J,Q){return J*J*J*Q}function Q7(J,Q,$,W,Z){return MX(J,Q)+kX(J,$)+LX(J,W)+VX(J,Z)}class _6 extends eJ{constructor(J=new X0,Q=new X0,$=new X0,W=new X0){super();this.isCubicBezierCurve=!0,this.type="CubicBezierCurve",this.v0=J,this.v1=Q,this.v2=$,this.v3=W}getPoint(J,Q=new X0){let $=Q,W=this.v0,Z=this.v1,K=this.v2,H=this.v3;return $.set(Q7(J,W.x,Z.x,K.x,H.x),Q7(J,W.y,Z.y,K.y,H.y)),$}copy(J){return super.copy(J),this.v0.copy(J.v0),this.v1.copy(J.v1),this.v2.copy(J.v2),this.v3.copy(J.v3),this}toJSON(){let J=super.toJSON();return J.v0=this.v0.toArray(),J.v1=this.v1.toArray(),J.v2=this.v2.toArray(),J.v3=this.v3.toArray(),J}fromJSON(J){return super.fromJSON(J),this.v0.fromArray(J.v0),this.v1.fromArray(J.v1),this.v2.fromArray(J.v2),this.v3.fromArray(J.v3),this}}class s$ extends eJ{constructor(J=new v,Q=new v,$=new v,W=new v){super();this.isCubicBezierCurve3=!0,this.type="CubicBezierCurve3",this.v0=J,this.v1=Q,this.v2=$,this.v3=W}getPoint(J,Q=new v){let $=Q,W=this.v0,Z=this.v1,K=this.v2,H=this.v3;return $.set(Q7(J,W.x,Z.x,K.x,H.x),Q7(J,W.y,Z.y,K.y,H.y),Q7(J,W.z,Z.z,K.z,H.z)),$}copy(J){return super.copy(J),this.v0.copy(J.v0),this.v1.copy(J.v1),this.v2.copy(J.v2),this.v3.copy(J.v3),this}toJSON(){let J=super.toJSON();return J.v0=this.v0.toArray(),J.v1=this.v1.toArray(),J.v2=this.v2.toArray(),J.v3=this.v3.toArray(),J}fromJSON(J){return super.fromJSON(J),this.v0.fromArray(J.v0),this.v1.fromArray(J.v1),this.v2.fromArray(J.v2),this.v3.fromArray(J.v3),this}}class P6 extends eJ{constructor(J=new X0,Q=new X0){super();this.isLineCurve=!0,this.type="LineCurve",this.v1=J,this.v2=Q}getPoint(J,Q=new X0){let $=Q;if(J===1)$.copy(this.v2);else $.copy(this.v2).sub(this.v1),$.multiplyScalar(J).add(this.v1);return $}getPointAt(J,Q){return this.getPoint(J,Q)}getTangent(J,Q=new X0){return Q.subVectors(this.v2,this.v1).normalize()}getTangentAt(J,Q){return this.getTangent(J,Q)}copy(J){return super.copy(J),this.v1.copy(J.v1),this.v2.copy(J.v2),this}toJSON(){let J=super.toJSON();return J.v1=this.v1.toArray(),J.v2=this.v2.toArray(),J}fromJSON(J){return super.fromJSON(J),this.v1.fromArray(J.v1),this.v2.fromArray(J.v2),this}}class i$ extends eJ{constructor(J=new v,Q=new v){super();this.isLineCurve3=!0,this.type="LineCurve3",this.v1=J,this.v2=Q}getPoint(J,Q=new v){let $=Q;if(J===1)$.copy(this.v2);else $.copy(this.v2).sub(this.v1),$.multiplyScalar(J).add(this.v1);return $}getPointAt(J,Q){return this.getPoint(J,Q)}getTangent(J,Q=new v){return Q.subVectors(this.v2,this.v1).normalize()}getTangentAt(J,Q){return this.getTangent(J,Q)}copy(J){return super.copy(J),this.v1.copy(J.v1),this.v2.copy(J.v2),this}toJSON(){let J=super.toJSON();return J.v1=this.v1.toArray(),J.v2=this.v2.toArray(),J}fromJSON(J){return super.fromJSON(J),this.v1.fromArray(J.v1),this.v2.fromArray(J.v2),this}}class C6 extends eJ{constructor(J=new X0,Q=new X0,$=new X0){super();this.isQuadraticBezierCurve=!0,this.type="QuadraticBezierCurve",this.v0=J,this.v1=Q,this.v2=$}getPoint(J,Q=new X0){let $=Q,W=this.v0,Z=this.v1,K=this.v2;return $.set(J7(J,W.x,Z.x,K.x),J7(J,W.y,Z.y,K.y)),$}copy(J){return super.copy(J),this.v0.copy(J.v0),this.v1.copy(J.v1),this.v2.copy(J.v2),this}toJSON(){let J=super.toJSON();return J.v0=this.v0.toArray(),J.v1=this.v1.toArray(),J.v2=this.v2.toArray(),J}fromJSON(J){return super.fromJSON(J),this.v0.fromArray(J.v0),this.v1.fromArray(J.v1),this.v2.fromArray(J.v2),this}}class o$ extends eJ{constructor(J=new v,Q=new v,$=new v){super();this.isQuadraticBezierCurve3=!0,this.type="QuadraticBezierCurve3",this.v0=J,this.v1=Q,this.v2=$}getPoint(J,Q=new v){let $=Q,W=this.v0,Z=this.v1,K=this.v2;return $.set(J7(J,W.x,Z.x,K.x),J7(J,W.y,Z.y,K.y),J7(J,W.z,Z.z,K.z)),$}copy(J){return super.copy(J),this.v0.copy(J.v0),this.v1.copy(J.v1),this.v2.copy(J.v2),this}toJSON(){let J=super.toJSON();return J.v0=this.v0.toArray(),J.v1=this.v1.toArray(),J.v2=this.v2.toArray(),J}fromJSON(J){return super.fromJSON(J),this.v0.fromArray(J.v0),this.v1.fromArray(J.v1),this.v2.fromArray(J.v2),this}}class w6 extends eJ{constructor(J=[]){super();this.isSplineCurve=!0,this.type="SplineCurve",this.points=J}getPoint(J,Q=new X0){let $=Q,W=this.points,Z=(W.length-1)*J,K=Math.floor(Z),H=Z-K,Y=W[K===0?K:K-1],X=W[K],U=W[K>W.length-2?W.length-1:K+1],G=W[K>W.length-3?W.length-1:K+2];return $.set(EZ(H,Y.x,X.x,U.x,G.x),EZ(H,Y.y,X.y,U.y,G.y)),$}copy(J){super.copy(J),this.points=[];for(let Q=0,$=J.points.length;Q<$;Q++){let W=J.points[Q];this.points.push(W.clone())}return this}toJSON(){let J=super.toJSON();J.points=[];for(let Q=0,$=this.points.length;Q<$;Q++){let W=this.points[Q];J.points.push(W.toArray())}return J}fromJSON(J){super.fromJSON(J),this.points=[];for(let Q=0,$=J.points.length;Q<$;Q++){let W=J.points[Q];this.points.push(new X0().fromArray(W))}return this}}var LQ=Object.freeze({__proto__:null,ArcCurve:u$,CatmullRomCurve3:n$,CubicBezierCurve:_6,CubicBezierCurve3:s$,EllipseCurve:D7,LineCurve:P6,LineCurve3:i$,QuadraticBezierCurve:C6,QuadraticBezierCurve3:o$,SplineCurve:w6});class a$ extends eJ{constructor(){super();this.type="CurvePath",this.curves=[],this.autoClose=!1,this.cacheLengths=null}add(J){this.curves.push(J)}closePath(){let J=this.curves[0].getPoint(0),Q=this.curves[this.curves.length-1].getPoint(1);if(!J.equals(Q)){let $=J.isVector2===!0?"LineCurve":"LineCurve3";this.curves.push(new LQ[$](Q,J))}return this}getPoint(J,Q){let $=J*this.getLength(),W=this.getCurveLengths(),Z=0;while(Z<W.length){if(W[Z]>=$){let K=W[Z]-$,H=this.curves[Z],Y=H.getLength(),X=Y===0?0:1-K/Y;return H.getPointAt(X,Q)}Z++}return null}getLength(){let J=this.getCurveLengths();return J[J.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let J=[],Q=0;for(let $=0,W=this.curves.length;$<W;$++)Q+=this.curves[$].getLength(),J.push(Q);return this.cacheLengths=J,J}getSpacedPoints(J=40){let Q=[];for(let $=0;$<=J;$++)Q.push(this.getPoint($/J));if(this.autoClose)Q.push(Q[0]);return Q}getPoints(J=12){let Q=[],$;for(let W=0,Z=this.curves;W<Z.length;W++){let K=Z[W],H=K.isEllipseCurve?J*2:K.isLineCurve||K.isLineCurve3?1:K.isSplineCurve?J*K.points.length:J,Y=K.getPoints(H);for(let X=0;X<Y.length;X++){let U=Y[X];if($&&$.equals(U))continue;Q.push(U),$=U}}if(this.autoClose&&Q.length>1&&!Q[Q.length-1].equals(Q[0]))Q.push(Q[0]);return Q}copy(J){super.copy(J),this.curves=[];for(let Q=0,$=J.curves.length;Q<$;Q++){let W=J.curves[Q];this.curves.push(W.clone())}return this.autoClose=J.autoClose,this.cacheLengths=null,this}toJSON(){let J=super.toJSON();J.autoClose=this.autoClose,J.curves=[];for(let Q=0,$=this.curves.length;Q<$;Q++){let W=this.curves[Q];J.curves.push(W.toJSON())}return J}fromJSON(J){super.fromJSON(J),this.autoClose=J.autoClose,this.curves=[];for(let Q=0,$=J.curves.length;Q<$;Q++){let W=J.curves[Q];this.curves.push(new LQ[W.type]().fromJSON(W))}return this.cacheLengths=null,this}}class H6 extends a${constructor(J){super();if(this.type="Path",this.currentPoint=new X0,J)this.setFromPoints(J)}setFromPoints(J){this.moveTo(J[0].x,J[0].y);for(let Q=1,$=J.length;Q<$;Q++)this.lineTo(J[Q].x,J[Q].y);return this}moveTo(J,Q){return this.currentPoint.set(J,Q),this}lineTo(J,Q){let $=new P6(this.currentPoint.clone(),new X0(J,Q));return this.curves.push($),this.currentPoint.set(J,Q),this}quadraticCurveTo(J,Q,$,W){let Z=new C6(this.currentPoint.clone(),new X0(J,Q),new X0($,W));return this.curves.push(Z),this.currentPoint.set($,W),this}bezierCurveTo(J,Q,$,W,Z,K){let H=new _6(this.currentPoint.clone(),new X0(J,Q),new X0($,W),new X0(Z,K));return this.curves.push(H),this.currentPoint.set(Z,K),this}splineThru(J){let Q=[this.currentPoint.clone()].concat(J),$=new w6(Q);return this.curves.push($),this.currentPoint.copy(J[J.length-1]),this}arc(J,Q,$,W,Z,K){let H=this.currentPoint.x,Y=this.currentPoint.y;return this.absarc(J+H,Q+Y,$,W,Z,K),this}absarc(J,Q,$,W,Z,K){return this.absellipse(J,Q,$,$,W,Z,K),this}ellipse(J,Q,$,W,Z,K,H,Y){let X=this.currentPoint.x,U=this.currentPoint.y;return this.absellipse(J+X,Q+U,$,W,Z,K,H,Y),this}absellipse(J,Q,$,W,Z,K,H,Y){let X=new D7(J,Q,$,W,Z,K,H,Y);if(this.curves.length>0){let G=X.getPoint(0);if(!G.equals(this.currentPoint))this.lineTo(G.x,G.y)}this.curves.push(X);let U=X.getPoint(1);return this.currentPoint.copy(U),this}copy(J){return super.copy(J),this.currentPoint.copy(J.currentPoint),this}toJSON(){let J=super.toJSON();return J.currentPoint=this.currentPoint.toArray(),J}fromJSON(J){return super.fromJSON(J),this.currentPoint.fromArray(J.currentPoint),this}}class r$ extends H6{constructor(J){super(J);this.uuid=H9(),this.type="Shape",this.holes=[]}getPointsHoles(J){let Q=[];for(let $=0,W=this.holes.length;$<W;$++)Q[$]=this.holes[$].getPoints(J);return Q}extractPoints(J){return{shape:this.getPoints(J),holes:this.getPointsHoles(J)}}copy(J){super.copy(J),this.holes=[];for(let Q=0,$=J.holes.length;Q<$;Q++){let W=J.holes[Q];this.holes.push(W.clone())}return this}toJSON(){let J=super.toJSON();J.uuid=this.uuid,J.holes=[];for(let Q=0,$=this.holes.length;Q<$;Q++){let W=this.holes[Q];J.holes.push(W.toJSON())}return J}fromJSON(J){super.fromJSON(J),this.uuid=J.uuid,this.holes=[];for(let Q=0,$=J.holes.length;Q<$;Q++){let W=J.holes[Q];this.holes.push(new H6().fromJSON(W))}return this}}function BX(J,Q,$=2){let W=Q&&Q.length,Z=W?Q[0]*$:J.length,K=mK(J,0,Z,$,!0),H=[];if(!K||K.next===K.prev)return H;let Y,X,U;if(W)K=PX(J,Q,K,$);if(J.length>80*$){Y=J[0],X=J[1];let G=Y,E=X;for(let N=$;N<Z;N+=$){let q=J[N],R=J[N+1];if(q<Y)Y=q;if(R<X)X=R;if(q>G)G=q;if(R>E)E=R}U=Math.max(G-Y,E-X),U=U!==0?32767/U:0}return W7(K,H,$,Y,X,U,0),H}function mK(J,Q,$,W,Z){let K;if(Z===xX(J,Q,$,W)>0)for(let H=Q;H<$;H+=W)K=qZ(H/W|0,J[H],J[H+1],K);else for(let H=$-W;H>=Q;H-=W)K=qZ(H/W|0,J[H],J[H+1],K);if(K&&y8(K,K.next))K7(K),K=K.next;return K}function Z8(J,Q){if(!J)return J;if(!Q)Q=J;let $=J,W;do if(W=!1,!$.steiner&&(y8($,$.next)||DJ($.prev,$,$.next)===0)){if(K7($),$=Q=$.prev,$===$.next)break;W=!0}else $=$.next;while(W||$!==Q);return Q}function W7(J,Q,$,W,Z,K,H){if(!J)return;if(!H&&K)jX(J,W,Z,K);let Y=J;while(J.prev!==J.next){let{prev:X,next:U}=J;if(K?IX(J,W,Z,K):zX(J)){Q.push(X.i,J.i,U.i),K7(J),J=U.next,Y=U.next;continue}if(J=U,J===Y){if(!H)W7(Z8(J),Q,$,W,Z,K,1);else if(H===1)J=AX(Z8(J),Q),W7(J,Q,$,W,Z,K,2);else if(H===2)_X(J,Q,$,W,Z,K);break}}}function zX(J){let Q=J.prev,$=J,W=J.next;if(DJ(Q,$,W)>=0)return!1;let Z=Q.x,K=$.x,H=W.x,Y=Q.y,X=$.y,U=W.y,G=Math.min(Z,K,H),E=Math.min(Y,X,U),N=Math.max(Z,K,H),q=Math.max(Y,X,U),R=W.next;while(R!==Q){if(R.x>=G&&R.x<=N&&R.y>=E&&R.y<=q&&a8(Z,Y,K,X,H,U,R.x,R.y)&&DJ(R.prev,R,R.next)>=0)return!1;R=R.next}return!0}function IX(J,Q,$,W){let Z=J.prev,K=J,H=J.next;if(DJ(Z,K,H)>=0)return!1;let Y=Z.x,X=K.x,U=H.x,G=Z.y,E=K.y,N=H.y,q=Math.min(Y,X,U),R=Math.min(G,E,N),V=Math.max(Y,X,U),F=Math.max(G,E,N),D=VQ(q,R,Q,$,W),I=VQ(V,F,Q,$,W),z=J.prevZ,L=J.nextZ;while(z&&z.z>=D&&L&&L.z<=I){if(z.x>=q&&z.x<=V&&z.y>=R&&z.y<=F&&z!==Z&&z!==H&&a8(Y,G,X,E,U,N,z.x,z.y)&&DJ(z.prev,z,z.next)>=0)return!1;if(z=z.prevZ,L.x>=q&&L.x<=V&&L.y>=R&&L.y<=F&&L!==Z&&L!==H&&a8(Y,G,X,E,U,N,L.x,L.y)&&DJ(L.prev,L,L.next)>=0)return!1;L=L.nextZ}while(z&&z.z>=D){if(z.x>=q&&z.x<=V&&z.y>=R&&z.y<=F&&z!==Z&&z!==H&&a8(Y,G,X,E,U,N,z.x,z.y)&&DJ(z.prev,z,z.next)>=0)return!1;z=z.prevZ}while(L&&L.z<=I){if(L.x>=q&&L.x<=V&&L.y>=R&&L.y<=F&&L!==Z&&L!==H&&a8(Y,G,X,E,U,N,L.x,L.y)&&DJ(L.prev,L,L.next)>=0)return!1;L=L.nextZ}return!0}function AX(J,Q){let $=J;do{let W=$.prev,Z=$.next.next;if(!y8(W,Z)&&dK(W,$,$.next,Z)&&Z7(W,Z)&&Z7(Z,W))Q.push(W.i,$.i,Z.i),K7($),K7($.next),$=J=Z;$=$.next}while($!==J);return Z8($)}function _X(J,Q,$,W,Z,K){let H=J;do{let Y=H.next.next;while(Y!==H.prev){if(H.i!==Y.i&&fX(H,Y)){let X=uK(H,Y);H=Z8(H,H.next),X=Z8(X,X.next),W7(H,Q,$,W,Z,K,0),W7(X,Q,$,W,Z,K,0);return}Y=Y.next}H=H.next}while(H!==J)}function PX(J,Q,$,W){let Z=[];for(let K=0,H=Q.length;K<H;K++){let Y=Q[K]*W,X=K<H-1?Q[K+1]*W:J.length,U=mK(J,Y,X,W,!1);if(U===U.next)U.steiner=!0;Z.push(vX(U))}Z.sort(CX);for(let K=0;K<Z.length;K++)$=wX(Z[K],$);return $}function CX(J,Q){let $=J.x-Q.x;if($===0){if($=J.y-Q.y,$===0){let W=(J.next.y-J.y)/(J.next.x-J.x),Z=(Q.next.y-Q.y)/(Q.next.x-Q.x);$=W-Z}}return $}function wX(J,Q){let $=TX(J,Q);if(!$)return Q;let W=uK($,J);return Z8(W,W.next),Z8($,$.next)}function TX(J,Q){let $=Q,W=J.x,Z=J.y,K=-1/0,H;if(y8(J,$))return $;do{if(y8(J,$.next))return $.next;else if(Z<=$.y&&Z>=$.next.y&&$.next.y!==$.y){let E=$.x+(Z-$.y)*($.next.x-$.x)/($.next.y-$.y);if(E<=W&&E>K){if(K=E,H=$.x<$.next.x?$:$.next,E===W)return H}}$=$.next}while($!==Q);if(!H)return null;let Y=H,X=H.x,U=H.y,G=1/0;$=H;do{if(W>=$.x&&$.x>=X&&W!==$.x&&lK(Z<U?W:K,Z,X,U,Z<U?K:W,Z,$.x,$.y)){let E=Math.abs(Z-$.y)/(W-$.x);if(Z7($,J)&&(E<G||E===G&&($.x>H.x||$.x===H.x&&SX(H,$))))H=$,G=E}$=$.next}while($!==Y);return H}function SX(J,Q){return DJ(J.prev,J,Q.prev)<0&&DJ(Q.next,J,J.next)<0}function jX(J,Q,$,W){let Z=J;do{if(Z.z===0)Z.z=VQ(Z.x,Z.y,Q,$,W);Z.prevZ=Z.prev,Z.nextZ=Z.next,Z=Z.next}while(Z!==J);Z.prevZ.nextZ=null,Z.prevZ=null,yX(Z)}function yX(J){let Q,$=1;do{let W=J,Z;J=null;let K=null;Q=0;while(W){Q++;let H=W,Y=0;for(let U=0;U<$;U++)if(Y++,H=H.nextZ,!H)break;let X=$;while(Y>0||X>0&&H){if(Y!==0&&(X===0||!H||W.z<=H.z))Z=W,W=W.nextZ,Y--;else Z=H,H=H.nextZ,X--;if(K)K.nextZ=Z;else J=Z;Z.prevZ=K,K=Z}W=H}K.nextZ=null,$*=2}while(Q>1);return J}function VQ(J,Q,$,W,Z){return J=(J-$)*Z|0,Q=(Q-W)*Z|0,J=(J|J<<8)&16711935,J=(J|J<<4)&252645135,J=(J|J<<2)&858993459,J=(J|J<<1)&1431655765,Q=(Q|Q<<8)&16711935,Q=(Q|Q<<4)&252645135,Q=(Q|Q<<2)&858993459,Q=(Q|Q<<1)&1431655765,J|Q<<1}function vX(J){let Q=J,$=J;do{if(Q.x<$.x||Q.x===$.x&&Q.y<$.y)$=Q;Q=Q.next}while(Q!==J);return $}function lK(J,Q,$,W,Z,K,H,Y){return(Z-H)*(Q-Y)>=(J-H)*(K-Y)&&(J-H)*(W-Y)>=($-H)*(Q-Y)&&($-H)*(K-Y)>=(Z-H)*(W-Y)}function a8(J,Q,$,W,Z,K,H,Y){return!(J===H&&Q===Y)&&lK(J,Q,$,W,Z,K,H,Y)}function fX(J,Q){return J.next.i!==Q.i&&J.prev.i!==Q.i&&!hX(J,Q)&&(Z7(J,Q)&&Z7(Q,J)&&bX(J,Q)&&(DJ(J.prev,J,Q.prev)||DJ(J,Q.prev,Q))||y8(J,Q)&&DJ(J.prev,J,J.next)>0&&DJ(Q.prev,Q,Q.next)>0)}function DJ(J,Q,$){return(Q.y-J.y)*($.x-Q.x)-(Q.x-J.x)*($.y-Q.y)}function y8(J,Q){return J.x===Q.x&&J.y===Q.y}function dK(J,Q,$,W){let Z=e7(DJ(J,Q,$)),K=e7(DJ(J,Q,W)),H=e7(DJ($,W,J)),Y=e7(DJ($,W,Q));if(Z!==K&&H!==Y)return!0;if(Z===0&&t7(J,$,Q))return!0;if(K===0&&t7(J,W,Q))return!0;if(H===0&&t7($,J,W))return!0;if(Y===0&&t7($,Q,W))return!0;return!1}function t7(J,Q,$){return Q.x<=Math.max(J.x,$.x)&&Q.x>=Math.min(J.x,$.x)&&Q.y<=Math.max(J.y,$.y)&&Q.y>=Math.min(J.y,$.y)}function e7(J){return J>0?1:J<0?-1:0}function hX(J,Q){let $=J;do{if($.i!==J.i&&$.next.i!==J.i&&$.i!==Q.i&&$.next.i!==Q.i&&dK($,$.next,J,Q))return!0;$=$.next}while($!==J);return!1}function Z7(J,Q){return DJ(J.prev,J,J.next)<0?DJ(J,Q,J.next)>=0&&DJ(J,J.prev,Q)>=0:DJ(J,Q,J.prev)<0||DJ(J,J.next,Q)<0}function bX(J,Q){let $=J,W=!1,Z=(J.x+Q.x)/2,K=(J.y+Q.y)/2;do{if($.y>K!==$.next.y>K&&$.next.y!==$.y&&Z<($.next.x-$.x)*(K-$.y)/($.next.y-$.y)+$.x)W=!W;$=$.next}while($!==J);return W}function uK(J,Q){let $=BQ(J.i,J.x,J.y),W=BQ(Q.i,Q.x,Q.y),Z=J.next,K=Q.prev;return J.next=Q,Q.prev=J,$.next=Z,Z.prev=$,W.next=$,$.prev=W,K.next=W,W.prev=K,W}function qZ(J,Q,$,W){let Z=BQ(J,Q,$);if(!W)Z.prev=Z,Z.next=Z;else Z.next=W.next,Z.prev=W,W.next.prev=Z,W.next=Z;return Z}function K7(J){if(J.next.prev=J.prev,J.prev.next=J.next,J.prevZ)J.prevZ.nextZ=J.nextZ;if(J.nextZ)J.nextZ.prevZ=J.prevZ}function BQ(J,Q,$){return{i:J,x:Q,y:$,prev:null,next:null,z:0,prevZ:null,nextZ:null,steiner:!1}}function xX(J,Q,$,W){let Z=0;for(let K=Q,H=$-W;K<$;K+=W)Z+=(J[H]-J[K])*(J[K+1]+J[H+1]),H=K;return Z}class cK{static triangulate(J,Q,$=2){return BX(J,Q,$)}}class Q8{static area(J){let Q=J.length,$=0;for(let W=Q-1,Z=0;Z<Q;W=Z++)$+=J[W].x*J[Z].y-J[Z].x*J[W].y;return $*0.5}static isClockWise(J){return Q8.area(J)<0}static triangulateShape(J,Q){let $=[],W=[],Z=[];FZ(J),DZ($,J);let K=J.length;Q.forEach(FZ);for(let Y=0;Y<Q.length;Y++)W.push(K),K+=Q[Y].length,DZ($,Q[Y]);let H=cK.triangulate($,W);for(let Y=0;Y<H.length;Y+=3)Z.push(H.slice(Y,Y+3));return Z}}function FZ(J){let Q=J.length;if(Q>2&&J[Q-1].equals(J[0]))J.pop()}function DZ(J,Q){for(let $=0;$<Q.length;$++)J.push(Q[$].x),J.push(Q[$].y)}class t$ extends zJ{constructor(J=new r$([new X0(0.5,0.5),new X0(-0.5,0.5),new X0(-0.5,-0.5),new X0(0.5,-0.5)]),Q={}){super();this.type="ExtrudeGeometry",this.parameters={shapes:J,options:Q},J=Array.isArray(J)?J:[J];let $=this,W=[],Z=[];for(let H=0,Y=J.length;H<Y;H++){let X=J[H];K(X)}this.setAttribute("position",new UJ(W,3)),this.setAttribute("uv",new UJ(Z,2)),this.computeVertexNormals();function K(H){let Y=[],X=Q.curveSegments!==void 0?Q.curveSegments:12,U=Q.steps!==void 0?Q.steps:1,G=Q.depth!==void 0?Q.depth:1,E=Q.bevelEnabled!==void 0?Q.bevelEnabled:!0,N=Q.bevelThickness!==void 0?Q.bevelThickness:0.2,q=Q.bevelSize!==void 0?Q.bevelSize:N-0.1,R=Q.bevelOffset!==void 0?Q.bevelOffset:0,V=Q.bevelSegments!==void 0?Q.bevelSegments:3,F=Q.extrudePath,D=Q.UVGenerator!==void 0?Q.UVGenerator:gX,I,z=!1,L,_,P,O;if(F){I=F.getSpacedPoints(U),z=!0,E=!1;let t=F.isCatmullRomCurve3?F.closed:!1;L=F.computeFrenetFrames(U,t),_=new v,P=new v,O=new v}if(!E)V=0,N=0,q=0,R=0;let B=H.extractPoints(X),w=B.shape,f=B.holes;if(!Q8.isClockWise(w)){w=w.reverse();for(let t=0,K0=f.length;t<K0;t++){let U0=f[t];if(Q8.isClockWise(U0))f[t]=U0.reverse()}}function p(t){let z0=t[0];for(let V0=1;V0<=t.length;V0++){let h0=V0%t.length,S0=t[h0],a0=S0.x-z0.x,r0=S0.y-z0.y,ZJ=a0*a0+r0*r0,y=Math.max(Math.abs(S0.x),Math.abs(S0.y),Math.abs(z0.x),Math.abs(z0.y)),LJ=0.000000000000000000010000000000000001*y*y;if(ZJ<=LJ){t.splice(h0,1),V0--;continue}z0=S0}}p(w),f.forEach(p);let r=f.length,C=w;for(let t=0;t<r;t++){let K0=f[t];w=w.concat(K0)}function c(t,K0,U0){if(!K0)p0("ExtrudeGeometry: vec does not exist");return t.clone().addScaledVector(K0,U0)}let n=w.length;function x(t,K0,U0){let z0,V0,h0,S0=t.x-K0.x,a0=t.y-K0.y,r0=U0.x-t.x,ZJ=U0.y-t.y,y=S0*S0+a0*a0,LJ=S0*ZJ-a0*r0;if(Math.abs(LJ)>Number.EPSILON){let c0=Math.sqrt(y),RJ=Math.sqrt(r0*r0+ZJ*ZJ),D0=K0.x-a0/c0,HJ=K0.y+S0/c0,b0=U0.x-ZJ/RJ,l0=U0.y+r0/RJ,VJ=((b0-D0)*ZJ-(l0-HJ)*r0)/(S0*ZJ-a0*r0);z0=D0+S0*VJ-t.x,V0=HJ+a0*VJ-t.y;let A=z0*z0+V0*V0;if(A<=2)return new X0(z0,V0);else h0=Math.sqrt(A/2)}else{let c0=!1;if(S0>Number.EPSILON){if(r0>Number.EPSILON)c0=!0}else if(S0<-Number.EPSILON){if(r0<-Number.EPSILON)c0=!0}else if(Math.sign(a0)===Math.sign(ZJ))c0=!0;if(c0)z0=-a0,V0=S0,h0=Math.sqrt(y);else z0=S0,V0=a0,h0=Math.sqrt(y/2)}return new X0(z0/h0,V0/h0)}let Z0=[];for(let t=0,K0=C.length,U0=K0-1,z0=t+1;t<K0;t++,U0++,z0++){if(U0===K0)U0=0;if(z0===K0)z0=0;Z0[t]=x(C[t],C[U0],C[z0])}let d=[],a,Q0=Z0.concat();for(let t=0,K0=r;t<K0;t++){let U0=f[t];a=[];for(let z0=0,V0=U0.length,h0=V0-1,S0=z0+1;z0<V0;z0++,h0++,S0++){if(h0===V0)h0=0;if(S0===V0)S0=0;a[z0]=x(U0[z0],U0[h0],U0[S0])}d.push(a),Q0=Q0.concat(a)}let B0;if(V===0)B0=Q8.triangulateShape(C,f);else{let t=[],K0=[];for(let U0=0;U0<V;U0++){let z0=U0/V,V0=N*Math.cos(z0*Math.PI/2),h0=q*Math.sin(z0*Math.PI/2)+R;for(let S0=0,a0=C.length;S0<a0;S0++){let r0=c(C[S0],Z0[S0],h0);if(L0(r0.x,r0.y,-V0),z0===0)t.push(r0)}for(let S0=0,a0=r;S0<a0;S0++){let r0=f[S0];a=d[S0];let ZJ=[];for(let y=0,LJ=r0.length;y<LJ;y++){let c0=c(r0[y],a[y],h0);if(L0(c0.x,c0.y,-V0),z0===0)ZJ.push(c0)}if(z0===0)K0.push(ZJ)}}B0=Q8.triangulateShape(t,K0)}let i=B0.length,$0=q+R;for(let t=0;t<n;t++){let K0=E?c(w[t],Q0[t],$0):w[t];if(!z)L0(K0.x,K0.y,0);else P.copy(L.normals[0]).multiplyScalar(K0.x),_.copy(L.binormals[0]).multiplyScalar(K0.y),O.copy(I[0]).add(P).add(_),L0(O.x,O.y,O.z)}for(let t=1;t<=U;t++)for(let K0=0;K0<n;K0++){let U0=E?c(w[K0],Q0[K0],$0):w[K0];if(!z)L0(U0.x,U0.y,G/U*t);else P.copy(L.normals[t]).multiplyScalar(U0.x),_.copy(L.binormals[t]).multiplyScalar(U0.y),O.copy(I[t]).add(P).add(_),L0(O.x,O.y,O.z)}for(let t=V-1;t>=0;t--){let K0=t/V,U0=N*Math.cos(K0*Math.PI/2),z0=q*Math.sin(K0*Math.PI/2)+R;for(let V0=0,h0=C.length;V0<h0;V0++){let S0=c(C[V0],Z0[V0],z0);L0(S0.x,S0.y,G+U0)}for(let V0=0,h0=f.length;V0<h0;V0++){let S0=f[V0];a=d[V0];for(let a0=0,r0=S0.length;a0<r0;a0++){let ZJ=c(S0[a0],a[a0],z0);if(!z)L0(ZJ.x,ZJ.y,G+U0);else L0(ZJ.x,ZJ.y+I[U-1].y,I[U-1].x+U0)}}}I0(),y0();function I0(){let t=W.length/3;if(E){let K0=0,U0=n*K0;for(let z0=0;z0<i;z0++){let V0=B0[z0];$J(V0[2]+U0,V0[1]+U0,V0[0]+U0)}K0=U+V*2,U0=n*K0;for(let z0=0;z0<i;z0++){let V0=B0[z0];$J(V0[0]+U0,V0[1]+U0,V0[2]+U0)}}else{for(let K0=0;K0<i;K0++){let U0=B0[K0];$J(U0[2],U0[1],U0[0])}for(let K0=0;K0<i;K0++){let U0=B0[K0];$J(U0[0]+n*U,U0[1]+n*U,U0[2]+n*U)}}$.addGroup(t,W.length/3-t,0)}function y0(){let t=W.length/3,K0=0;v0(C,K0),K0+=C.length;for(let U0=0,z0=f.length;U0<z0;U0++){let V0=f[U0];v0(V0,K0),K0+=V0.length}$.addGroup(t,W.length/3-t,1)}function v0(t,K0){let U0=t.length;while(--U0>=0){let z0=U0,V0=U0-1;if(V0<0)V0=t.length-1;for(let h0=0,S0=U+V*2;h0<S0;h0++){let a0=n*h0,r0=n*(h0+1),ZJ=K0+z0+a0,y=K0+V0+a0,LJ=K0+V0+r0,c0=K0+z0+r0;i0(ZJ,y,LJ,c0)}}}function L0(t,K0,U0){Y.push(t),Y.push(K0),Y.push(U0)}function $J(t,K0,U0){x0(t),x0(K0),x0(U0);let z0=W.length/3,V0=D.generateTopUV($,W,z0-3,z0-2,z0-1);QJ(V0[0]),QJ(V0[1]),QJ(V0[2])}function i0(t,K0,U0,z0){x0(t),x0(K0),x0(z0),x0(K0),x0(U0),x0(z0);let V0=W.length/3,h0=D.generateSideWallUV($,W,V0-6,V0-3,V0-2,V0-1);QJ(h0[0]),QJ(h0[1]),QJ(h0[3]),QJ(h0[1]),QJ(h0[2]),QJ(h0[3])}function x0(t){W.push(Y[t*3+0]),W.push(Y[t*3+1]),W.push(Y[t*3+2])}function QJ(t){Z.push(t.x),Z.push(t.y)}}}copy(J){return super.copy(J),this.parameters=Object.assign({},J.parameters),this}toJSON(){let J=super.toJSON(),Q=this.parameters.shapes,$=this.parameters.options;return pX(Q,$,J)}static fromJSON(J,Q){let $=[];for(let Z=0,K=J.shapes.length;Z<K;Z++){let H=Q[J.shapes[Z]];$.push(H)}let W=J.options.extrudePath;if(W!==void 0)J.options.extrudePath=new LQ[W.type]().fromJSON(W);return new t$($,J.options)}}var gX={generateTopUV:function(J,Q,$,W,Z){let K=Q[$*3],H=Q[$*3+1],Y=Q[W*3],X=Q[W*3+1],U=Q[Z*3],G=Q[Z*3+1];return[new X0(K,H),new X0(Y,X),new X0(U,G)]},generateSideWallUV:function(J,Q,$,W,Z,K){let H=Q[$*3],Y=Q[$*3+1],X=Q[$*3+2],U=Q[W*3],G=Q[W*3+1],E=Q[W*3+2],N=Q[Z*3],q=Q[Z*3+1],R=Q[Z*3+2],V=Q[K*3],F=Q[K*3+1],D=Q[K*3+2];if(Math.abs(Y-G)<Math.abs(H-U))return[new X0(H,1-X),new X0(U,1-E),new X0(N,1-R),new X0(V,1-D)];else return[new X0(Y,1-X),new X0(G,1-E),new X0(q,1-R),new X0(F,1-D)]}};function pX(J,Q,$){if($.shapes=[],Array.isArray(J))for(let W=0,Z=J.length;W<Z;W++){let K=J[W];$.shapes.push(K.uuid)}else $.shapes.push(J.uuid);if($.options=Object.assign({},Q),Q.extrudePath!==void 0)$.options.extrudePath=Q.extrudePath.toJSON();return $}class O7 extends zJ{constructor(J=1,Q=1,$=1,W=1){super();this.type="PlaneGeometry",this.parameters={width:J,height:Q,widthSegments:$,heightSegments:W};let Z=J/2,K=Q/2,H=Math.floor($),Y=Math.floor(W),X=H+1,U=Y+1,G=J/H,E=Q/Y,N=[],q=[],R=[],V=[];for(let F=0;F<U;F++){let D=F*E-K;for(let I=0;I<X;I++){let z=I*G-Z;q.push(z,-D,0),R.push(0,0,1),V.push(I/H),V.push(1-F/Y)}}for(let F=0;F<Y;F++)for(let D=0;D<H;D++){let I=D+X*F,z=D+X*(F+1),L=D+1+X*(F+1),_=D+1+X*F;N.push(I,z,_),N.push(z,L,_)}this.setIndex(N),this.setAttribute("position",new UJ(q,3)),this.setAttribute("normal",new UJ(R,3)),this.setAttribute("uv",new UJ(V,2))}copy(J){return super.copy(J),this.parameters=Object.assign({},J.parameters),this}static fromJSON(J){return new O7(J.width,J.height,J.widthSegments,J.heightSegments)}}class e$ extends zJ{constructor(J=0.5,Q=1,$=32,W=1,Z=0,K=Math.PI*2){super();this.type="RingGeometry",this.parameters={innerRadius:J,outerRadius:Q,thetaSegments:$,phiSegments:W,thetaStart:Z,thetaLength:K},$=Math.max(3,$),W=Math.max(1,W);let H=[],Y=[],X=[],U=[],G=J,E=(Q-J)/W,N=new v,q=new X0;for(let R=0;R<=W;R++){for(let V=0;V<=$;V++){let F=Z+V/$*K;N.x=G*Math.cos(F),N.y=G*Math.sin(F),Y.push(N.x,N.y,N.z),X.push(0,0,1),q.x=(N.x/Q+1)/2,q.y=(N.y/Q+1)/2,U.push(q.x,q.y)}G+=E}for(let R=0;R<W;R++){let V=R*($+1);for(let F=0;F<$;F++){let D=F+V,I=D,z=D+$+1,L=D+$+2,_=D+1;H.push(I,z,_),H.push(z,L,_)}}this.setIndex(H),this.setAttribute("position",new UJ(Y,3)),this.setAttribute("normal",new UJ(X,3)),this.setAttribute("uv",new UJ(U,2))}copy(J){return super.copy(J),this.parameters=Object.assign({},J.parameters),this}static fromJSON(J){return new e$(J.innerRadius,J.outerRadius,J.thetaSegments,J.phiSegments,J.thetaStart,J.thetaLength)}}class JW extends zJ{constructor(J=1,Q=32,$=16,W=0,Z=Math.PI*2,K=0,H=Math.PI){super();this.type="SphereGeometry",this.parameters={radius:J,widthSegments:Q,heightSegments:$,phiStart:W,phiLength:Z,thetaStart:K,thetaLength:H},Q=Math.max(3,Math.floor(Q)),$=Math.max(2,Math.floor($));let Y=Math.min(K+H,Math.PI),X=0,U=[],G=new v,E=new v,N=[],q=[],R=[],V=[];for(let F=0;F<=$;F++){let D=[],I=F/$,z=K+I*H,L=J*Math.cos(z),_=Math.sqrt(J*J-L*L),P=0;if(F===0&&K===0)P=0.5/Q;else if(F===$&&Y===Math.PI)P=-0.5/Q;for(let O=0;O<=Q;O++){let B=O/Q,w=W+B*Z;G.x=-_*Math.cos(w),G.y=L,G.z=_*Math.sin(w),q.push(G.x,G.y,G.z),E.copy(G).normalize(),R.push(E.x,E.y,E.z),V.push(B+P,1-I),D.push(X++)}U.push(D)}for(let F=0;F<$;F++)for(let D=0;D<Q;D++){let I=U[F][D+1],z=U[F][D],L=U[F+1][D],_=U[F+1][D+1];if(F!==0||K>0)N.push(I,z,_);if(F!==$-1||Y<Math.PI)N.push(z,L,_)}this.setIndex(N),this.setAttribute("position",new UJ(q,3)),this.setAttribute("normal",new UJ(R,3)),this.setAttribute("uv",new UJ(V,2))}copy(J){return super.copy(J),this.parameters=Object.assign({},J.parameters),this}static fromJSON(J){return new JW(J.radius,J.widthSegments,J.heightSegments,J.phiStart,J.phiLength,J.thetaStart,J.thetaLength)}}class nK extends zJ{constructor(J=null){super();if(this.type="WireframeGeometry",this.parameters={geometry:J},J!==null){let Q=[],$=new Set,W=new v,Z=new v;if(J.index!==null){let K=J.attributes.position,H=J.index,Y=J.groups;if(Y.length===0)Y=[{start:0,count:H.count,materialIndex:0}];for(let X=0,U=Y.length;X<U;++X){let G=Y[X],E=G.start,N=G.count;for(let q=E,R=E+N;q<R;q+=3)for(let V=0;V<3;V++){let F=H.getX(q+V),D=H.getX(q+(V+1)%3);if(W.fromBufferAttribute(K,F),Z.fromBufferAttribute(K,D),OZ(W,Z,$)===!0)Q.push(W.x,W.y,W.z),Q.push(Z.x,Z.y,Z.z)}}}else{let K=J.attributes.position;for(let H=0,Y=K.count/3;H<Y;H++)for(let X=0;X<3;X++){let U=3*H+X,G=3*H+(X+1)%3;if(W.fromBufferAttribute(K,U),Z.fromBufferAttribute(K,G),OZ(W,Z,$)===!0)Q.push(W.x,W.y,W.z),Q.push(Z.x,Z.y,Z.z)}}this.setAttribute("position",new UJ(Q,3))}}copy(J){return super.copy(J),this.parameters=Object.assign({},J.parameters),this}}function OZ(J,Q,$){let W=`${J.x},${J.y},${J.z}-${Q.x},${Q.y},${Q.z}`,Z=`${Q.x},${Q.y},${Q.z}-${J.x},${J.y},${J.z}`;if($.has(W)===!0||$.has(Z)===!0)return!1;else return $.add(W),$.add(Z),!0}class sK extends sJ{constructor(J){super();this.isShadowMaterial=!0,this.type="ShadowMaterial",this.color=new g0(0),this.transparent=!0,this.fog=!0,this.setValues(J)}copy(J){return super.copy(J),this.color.copy(J.color),this.fog=J.fog,this}}function G8(J){let Q={};for(let $ in J){Q[$]={};for(let W in J[$]){let Z=J[$][W];if(RZ(Z))if(Z.isRenderTargetTexture)w0("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),Q[$][W]=null;else Q[$][W]=Z.clone();else if(Array.isArray(Z))if(RZ(Z[0])){let K=[];for(let H=0,Y=Z.length;H<Y;H++)K[H]=Z[H].clone();Q[$][W]=K}else Q[$][W]=Z.slice();else Q[$][W]=Z}}return Q}function fJ(J){let Q={};for(let $=0;$<J.length;$++){let W=G8(J[$]);for(let Z in W)Q[Z]=W[Z]}return Q}function RZ(J){return J&&(J.isColor||J.isMatrix3||J.isMatrix4||J.isVector2||J.isVector3||J.isVector4||J.isTexture||J.isQuaternion)}function mX(J){let Q=[];for(let $=0;$<J.length;$++)Q.push(J[$].clone());return Q}function QW(J){let Q=J.getRenderTarget();if(Q===null)return J.outputColorSpace;if(Q.isXRRenderTarget===!0)return Q.texture.colorSpace;return t0.workingColorSpace}var iK={clone:G8,merge:fJ},lX=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,dX=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`;class w9 extends sJ{constructor(J){super();if(this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=lX,this.fragmentShader=dX,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,J!==void 0)this.setValues(J)}copy(J){return super.copy(J),this.fragmentShader=J.fragmentShader,this.vertexShader=J.vertexShader,this.uniforms=G8(J.uniforms),this.uniformsGroups=mX(J.uniformsGroups),this.defines=Object.assign({},J.defines),this.wireframe=J.wireframe,this.wireframeLinewidth=J.wireframeLinewidth,this.fog=J.fog,this.lights=J.lights,this.clipping=J.clipping,this.extensions=Object.assign({},J.extensions),this.glslVersion=J.glslVersion,this.defaultAttributeValues=Object.assign({},J.defaultAttributeValues),this.index0AttributeName=J.index0AttributeName,this.uniformsNeedUpdate=J.uniformsNeedUpdate,this}toJSON(J){let Q=super.toJSON(J);Q.glslVersion=this.glslVersion,Q.uniforms={};for(let W in this.uniforms){let K=this.uniforms[W].value;if(K&&K.isTexture)Q.uniforms[W]={type:"t",value:K.toJSON(J).uuid};else if(K&&K.isColor)Q.uniforms[W]={type:"c",value:K.getHex()};else if(K&&K.isVector2)Q.uniforms[W]={type:"v2",value:K.toArray()};else if(K&&K.isVector3)Q.uniforms[W]={type:"v3",value:K.toArray()};else if(K&&K.isVector4)Q.uniforms[W]={type:"v4",value:K.toArray()};else if(K&&K.isMatrix3)Q.uniforms[W]={type:"m3",value:K.toArray()};else if(K&&K.isMatrix4)Q.uniforms[W]={type:"m4",value:K.toArray()};else Q.uniforms[W]={value:K}}if(Object.keys(this.defines).length>0)Q.defines=this.defines;Q.vertexShader=this.vertexShader,Q.fragmentShader=this.fragmentShader,Q.lights=this.lights,Q.clipping=this.clipping;let $={};for(let W in this.extensions)if(this.extensions[W]===!0)$[W]=!0;if(Object.keys($).length>0)Q.extensions=$;return Q}fromJSON(J,Q){if(super.fromJSON(J,Q),J.uniforms!==void 0)for(let $ in J.uniforms){let W=J.uniforms[$];switch(this.uniforms[$]={},W.type){case"t":this.uniforms[$].value=Q[W.value]||null;break;case"c":this.uniforms[$].value=new g0().setHex(W.value);break;case"v2":this.uniforms[$].value=new X0().fromArray(W.value);break;case"v3":this.uniforms[$].value=new v().fromArray(W.value);break;case"v4":this.uniforms[$].value=new GJ().fromArray(W.value);break;case"m3":this.uniforms[$].value=new d0().fromArray(W.value);break;case"m4":this.uniforms[$].value=new s0().fromArray(W.value);break;default:this.uniforms[$].value=W.value}}if(J.defines!==void 0)this.defines=J.defines;if(J.vertexShader!==void 0)this.vertexShader=J.vertexShader;if(J.fragmentShader!==void 0)this.fragmentShader=J.fragmentShader;if(J.glslVersion!==void 0)this.glslVersion=J.glslVersion;if(J.extensions!==void 0)for(let $ in J.extensions)this.extensions[$]=J.extensions[$];if(J.lights!==void 0)this.lights=J.lights;if(J.clipping!==void 0)this.clipping=J.clipping;return this}}class $W extends w9{constructor(J){super(J);this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}}class WW extends sJ{constructor(J){super();this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new g0(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new g0(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=0,this.normalScale=new X0(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Z9,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(J)}copy(J){return super.copy(J),this.defines={STANDARD:""},this.color.copy(J.color),this.roughness=J.roughness,this.metalness=J.metalness,this.map=J.map,this.lightMap=J.lightMap,this.lightMapIntensity=J.lightMapIntensity,this.aoMap=J.aoMap,this.aoMapIntensity=J.aoMapIntensity,this.emissive.copy(J.emissive),this.emissiveMap=J.emissiveMap,this.emissiveIntensity=J.emissiveIntensity,this.bumpMap=J.bumpMap,this.bumpScale=J.bumpScale,this.normalMap=J.normalMap,this.normalMapType=J.normalMapType,this.normalScale.copy(J.normalScale),this.displacementMap=J.displacementMap,this.displacementScale=J.displacementScale,this.displacementBias=J.displacementBias,this.roughnessMap=J.roughnessMap,this.metalnessMap=J.metalnessMap,this.alphaMap=J.alphaMap,this.envMap=J.envMap,this.envMapRotation.copy(J.envMapRotation),this.envMapIntensity=J.envMapIntensity,this.wireframe=J.wireframe,this.wireframeLinewidth=J.wireframeLinewidth,this.wireframeLinecap=J.wireframeLinecap,this.wireframeLinejoin=J.wireframeLinejoin,this.flatShading=J.flatShading,this.fog=J.fog,this}}class oK extends WW{constructor(J){super();this.isMeshPhysicalMaterial=!0,this.defines={STANDARD:"",PHYSICAL:""},this.type="MeshPhysicalMaterial",this.anisotropyRotation=0,this.anisotropyMap=null,this.clearcoatMap=null,this.clearcoatRoughness=0,this.clearcoatRoughnessMap=null,this.clearcoatNormalScale=new X0(1,1),this.clearcoatNormalMap=null,this.diffuseRoughnessMap=null,this.ior=1.5,Object.defineProperty(this,"reflectivity",{get:function(){return m0(2.5*(this.ior-1)/(this.ior+1),0,1)},set:function(Q){this.ior=(1+0.4*Q)/(1-0.4*Q)}}),this.iridescenceMap=null,this.iridescenceIOR=1.3,this.iridescenceThicknessMinimum=100,this.iridescenceThicknessMaximum=400,this.iridescenceThicknessMap=null,this.sheenColor=new g0(0),this.sheenColorMap=null,this.sheenRoughness=1,this.sheenRoughnessMap=null,this.transmissionMap=null,this.thickness=0,this.thicknessMap=null,this.attenuationDistance=1/0,this.attenuationColor=new g0(1,1,1),this.specularIntensity=1,this.specularIntensityMap=null,this.specularColor=new g0(1,1,1),this.specularColorMap=null,this._anisotropy=0,this._clearcoat=0,this._diffuseRoughness=0,this._dispersion=0,this._iridescence=0,this._retroreflectivity=0,this._sheen=0,this._transmission=0,this.setValues(J)}get anisotropy(){return this._anisotropy}set anisotropy(J){if(this._anisotropy>0!==J>0)this.version++;this._anisotropy=J}get clearcoat(){return this._clearcoat}set clearcoat(J){if(this._clearcoat>0!==J>0)this.version++;this._clearcoat=J}get diffuseRoughness(){return this._diffuseRoughness}set diffuseRoughness(J){if(this._diffuseRoughness>0!==J>0)this.version++;this._diffuseRoughness=J}get iridescence(){return this._iridescence}set iridescence(J){if(this._iridescence>0!==J>0)this.version++;this._iridescence=J}get dispersion(){return this._dispersion}set dispersion(J){if(this._dispersion>0!==J>0)this.version++;this._dispersion=J}get retroreflectivity(){return this._retroreflectivity}set retroreflectivity(J){if(this._retroreflectivity>0!==J>0)this.version++;this._retroreflectivity=J}get sheen(){return this._sheen}set sheen(J){if(this._sheen>0!==J>0)this.version++;this._sheen=J}get transmission(){return this._transmission}set transmission(J){if(this._transmission>0!==J>0)this.version++;this._transmission=J}get iridescenceThicknessRange(){return $8('MeshPhysicalMaterial: The "iridescenceThicknessRange" property has been replaced by "iridescenceThicknessMinimum" and "iridescenceThicknessMaximum".'),[this.iridescenceThicknessMinimum,this.iridescenceThicknessMaximum]}set iridescenceThicknessRange(J){$8('MeshPhysicalMaterial: The "iridescenceThicknessRange" property has been replaced by "iridescenceThicknessMinimum" and "iridescenceThicknessMaximum".'),this.iridescenceThicknessMinimum=J[0],this.iridescenceThicknessMaximum=J[1]}copy(J){return super.copy(J),this.defines={STANDARD:"",PHYSICAL:""},this.anisotropy=J.anisotropy,this.anisotropyRotation=J.anisotropyRotation,this.anisotropyMap=J.anisotropyMap,this.clearcoat=J.clearcoat,this.clearcoatMap=J.clearcoatMap,this.clearcoatRoughness=J.clearcoatRoughness,this.clearcoatRoughnessMap=J.clearcoatRoughnessMap,this.clearcoatNormalMap=J.clearcoatNormalMap,this.clearcoatNormalScale.copy(J.clearcoatNormalScale),this.diffuseRoughness=J.diffuseRoughness,this.diffuseRoughnessMap=J.diffuseRoughnessMap,this.dispersion=J.dispersion,this.ior=J.ior,this.iridescence=J.iridescence,this.iridescenceMap=J.iridescenceMap,this.iridescenceIOR=J.iridescenceIOR,this.iridescenceThicknessMinimum=J.iridescenceThicknessMinimum,this.iridescenceThicknessMaximum=J.iridescenceThicknessMaximum,this.iridescenceThicknessMap=J.iridescenceThicknessMap,this.retroreflectivity=J.retroreflectivity,this.sheen=J.sheen,this.sheenColor.copy(J.sheenColor),this.sheenColorMap=J.sheenColorMap,this.sheenRoughness=J.sheenRoughness,this.sheenRoughnessMap=J.sheenRoughnessMap,this.transmission=J.transmission,this.transmissionMap=J.transmissionMap,this.thickness=J.thickness,this.thicknessMap=J.thicknessMap,this.attenuationDistance=J.attenuationDistance,this.attenuationColor.copy(J.attenuationColor),this.specularIntensity=J.specularIntensity,this.specularIntensityMap=J.specularIntensityMap,this.specularColor.copy(J.specularColor),this.specularColorMap=J.specularColorMap,this}}class aK extends sJ{constructor(J){super();this.isMeshPhongMaterial=!0,this.type="MeshPhongMaterial",this.color=new g0(16777215),this.specular=new g0(1118481),this.shininess=30,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new g0(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=0,this.normalScale=new X0(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Z9,this.combine=0,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=0.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(J)}copy(J){return super.copy(J),this.color.copy(J.color),this.specular.copy(J.specular),this.shininess=J.shininess,this.map=J.map,this.lightMap=J.lightMap,this.lightMapIntensity=J.lightMapIntensity,this.aoMap=J.aoMap,this.aoMapIntensity=J.aoMapIntensity,this.emissive.copy(J.emissive),this.emissiveMap=J.emissiveMap,this.emissiveIntensity=J.emissiveIntensity,this.bumpMap=J.bumpMap,this.bumpScale=J.bumpScale,this.normalMap=J.normalMap,this.normalMapType=J.normalMapType,this.normalScale.copy(J.normalScale),this.displacementMap=J.displacementMap,this.displacementScale=J.displacementScale,this.displacementBias=J.displacementBias,this.specularMap=J.specularMap,this.alphaMap=J.alphaMap,this.envMap=J.envMap,this.envMapRotation.copy(J.envMapRotation),this.combine=J.combine,this.reflectivity=J.reflectivity,this.envMapIntensity=J.envMapIntensity,this.refractionRatio=J.refractionRatio,this.wireframe=J.wireframe,this.wireframeLinewidth=J.wireframeLinewidth,this.wireframeLinecap=J.wireframeLinecap,this.wireframeLinejoin=J.wireframeLinejoin,this.flatShading=J.flatShading,this.fog=J.fog,this}}class rK extends sJ{constructor(J){super();this.isMeshLambertMaterial=!0,this.type="MeshLambertMaterial",this.color=new g0(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new g0(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=0,this.normalScale=new X0(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Z9,this.combine=0,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=0.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(J)}copy(J){return super.copy(J),this.color.copy(J.color),this.map=J.map,this.lightMap=J.lightMap,this.lightMapIntensity=J.lightMapIntensity,this.aoMap=J.aoMap,this.aoMapIntensity=J.aoMapIntensity,this.emissive.copy(J.emissive),this.emissiveMap=J.emissiveMap,this.emissiveIntensity=J.emissiveIntensity,this.bumpMap=J.bumpMap,this.bumpScale=J.bumpScale,this.normalMap=J.normalMap,this.normalMapType=J.normalMapType,this.normalScale.copy(J.normalScale),this.displacementMap=J.displacementMap,this.displacementScale=J.displacementScale,this.displacementBias=J.displacementBias,this.specularMap=J.specularMap,this.alphaMap=J.alphaMap,this.envMap=J.envMap,this.envMapRotation.copy(J.envMapRotation),this.combine=J.combine,this.reflectivity=J.reflectivity,this.envMapIntensity=J.envMapIntensity,this.refractionRatio=J.refractionRatio,this.wireframe=J.wireframe,this.wireframeLinewidth=J.wireframeLinewidth,this.wireframeLinecap=J.wireframeLinecap,this.wireframeLinejoin=J.wireframeLinejoin,this.flatShading=J.flatShading,this.fog=J.fog,this}}class ZW extends sJ{constructor(J){super();this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=3200,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(J)}copy(J){return super.copy(J),this.depthPacking=J.depthPacking,this.map=J.map,this.alphaMap=J.alphaMap,this.displacementMap=J.displacementMap,this.displacementScale=J.displacementScale,this.displacementBias=J.displacementBias,this.wireframe=J.wireframe,this.wireframeLinewidth=J.wireframeLinewidth,this}}class KW extends sJ{constructor(J){super();this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(J)}copy(J){return super.copy(J),this.map=J.map,this.alphaMap=J.alphaMap,this.displacementMap=J.displacementMap,this.displacementScale=J.displacementScale,this.displacementBias=J.displacementBias,this}}class tK extends sJ{constructor(J){super();this.isMeshMatcapMaterial=!0,this.defines={MATCAP:""},this.type="MeshMatcapMaterial",this.color=new g0(16777215),this.matcap=null,this.map=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=0,this.normalScale=new X0(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.alphaMap=null,this.wireframe=!1,this.wireframeLinewidth=1,this.flatShading=!1,this.fog=!0,this.setValues(J)}copy(J){return super.copy(J),this.defines={MATCAP:""},this.color.copy(J.color),this.matcap=J.matcap,this.map=J.map,this.bumpMap=J.bumpMap,this.bumpScale=J.bumpScale,this.normalMap=J.normalMap,this.normalMapType=J.normalMapType,this.normalScale.copy(J.normalScale),this.displacementMap=J.displacementMap,this.displacementScale=J.displacementScale,this.displacementBias=J.displacementBias,this.alphaMap=J.alphaMap,this.wireframe=J.wireframe,this.wireframeLinewidth=J.wireframeLinewidth,this.flatShading=J.flatShading,this.fog=J.fog,this}}function h9(J,Q){if(!J||J.constructor===Q)return J;if(typeof Q.BYTES_PER_ELEMENT==="number")return new Q(J);return Array.prototype.slice.call(J)}function r8(J){return J!==void 0&&J.inTangents!==void 0&&J.outTangents!==void 0}function uX(J){function Q(Z,K){return J[Z]-J[K]}let $=J.length,W=new Array($);for(let Z=0;Z!==$;++Z)W[Z]=Z;return W.sort(Q),W}function MZ(J,Q,$){let W=J.length,Z=new J.constructor(W);for(let K=0,H=0;H!==W;++K){let Y=$[K]*Q;for(let X=0;X!==Q;++X)Z[H++]=J[Y+X]}return Z}function cX(J,Q,$,W){let Z=1,K=J[0];while(K!==void 0&&K[W]===void 0)K=J[Z++];if(K===void 0)return;let H=K[W];if(H===void 0)return;if(Array.isArray(H))do{if(H=K[W],H!==void 0)Q.push(K.time),$.push(...H);K=J[Z++]}while(K!==void 0);else if(H.toArray!==void 0)do{if(H=K[W],H!==void 0)Q.push(K.time),H.toArray($,$.length);K=J[Z++]}while(K!==void 0);else do{if(H=K[W],H!==void 0)Q.push(K.time),$.push(H);K=J[Z++]}while(K!==void 0)}class N8{constructor(J,Q,$,W){this.parameterPositions=J,this._cachedIndex=0,this.resultBuffer=W!==void 0?W:new Q.constructor($),this.sampleValues=Q,this.valueSize=$,this.settings=null,this.DefaultSettings_={}}evaluate(J){let Q=this.parameterPositions,$=this._cachedIndex,W=Q[$],Z=Q[$-1];$:{J:{let K;Q:{W:if(!(J<W)){for(let H=$+2;;){if(W===void 0){if(J<Z)break W;return $=Q.length,this._cachedIndex=$,this.copySampleValue_($-1)}if($===H)break;if(Z=W,W=Q[++$],J<W)break J}K=Q.length;break Q}if(!(J>=Z)){let H=Q[1];if(J<H)$=2,Z=H;for(let Y=$-2;;){if(Z===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if($===Y)break;if(W=Z,Z=Q[--$-1],J>=Z)break J}K=$,$=0;break Q}break $}while($<K){let H=$+K>>>1;if(J<Q[H])K=H;else $=H+1}if(W=Q[$],Z=Q[$-1],Z===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(W===void 0)return $=Q.length,this._cachedIndex=$,this.copySampleValue_($-1)}this._cachedIndex=$,this.intervalChanged_($,Z,W)}return this.interpolate_($,Z,J,W)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(J){let Q=this.resultBuffer,$=this.sampleValues,W=this.valueSize,Z=J*W;for(let K=0;K!==W;++K)Q[K]=$[Z+K];return Q}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}}class HW extends N8{constructor(J,Q,$,W){super(J,Q,$,W);this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:2400,endingEnd:2400}}intervalChanged_(J,Q,$){let W=this.parameterPositions,Z=J-2,K=J+1,H=W[Z],Y=W[K];if(H===void 0)switch(this.getSettings_().endingStart){case 2401:Z=J,H=2*Q-$;break;case 2402:Z=W.length-2,H=Q+W[Z]-W[Z+1];break;default:Z=J,H=$}if(Y===void 0)switch(this.getSettings_().endingEnd){case 2401:K=J,Y=2*$-Q;break;case 2402:K=1,Y=$+W[1]-W[0];break;default:K=J-1,Y=Q}let X=($-Q)*0.5,U=this.valueSize;this._weightPrev=X/(Q-H),this._weightNext=X/(Y-$),this._offsetPrev=Z*U,this._offsetNext=K*U}interpolate_(J,Q,$,W){let Z=this.resultBuffer,K=this.sampleValues,H=this.valueSize,Y=J*H,X=Y-H,U=this._offsetPrev,G=this._offsetNext,E=this._weightPrev,N=this._weightNext,q=($-Q)/(W-Q),R=q*q,V=R*q,F=-E*V+2*E*R-E*q,D=(1+E)*V+(-1.5-2*E)*R+(-0.5+E)*q+1,I=(-1-N)*V+(1.5+N)*R+0.5*q,z=N*V-N*R;for(let L=0;L!==H;++L)Z[L]=F*K[U+L]+D*K[X+L]+I*K[Y+L]+z*K[G+L];return Z}}class YW extends N8{constructor(J,Q,$,W){super(J,Q,$,W)}interpolate_(J,Q,$,W){let Z=this.resultBuffer,K=this.sampleValues,H=this.valueSize,Y=J*H,X=Y-H,U=($-Q)/(W-Q),G=1-U;for(let E=0;E!==H;++E)Z[E]=K[X+E]*G+K[Y+E]*U;return Z}}class XW extends N8{constructor(J,Q,$,W){super(J,Q,$,W)}interpolate_(J){return this.copySampleValue_(J-1)}}class UW extends N8{interpolate_(J,Q,$,W){let Z=this.resultBuffer,K=this.sampleValues,H=this.valueSize,Y=J*H,X=Y-H,U=this.inTangents,G=this.outTangents;if(!U||!G){let q=($-Q)/(W-Q),R=1-q;for(let V=0;V!==H;++V)Z[V]=K[X+V]*R+K[Y+V]*q;return Z}let E=H*2,N=J-1;for(let q=0;q!==H;++q){let R=K[X+q],V=K[Y+q],F=N*E+q*2,D=G[F],I=G[F+1],z=J*E+q*2,L=U[z],_=U[z+1],P=sX($,Q,D,L,W);Z[q]=eK(P,R,I,_,V)}return Z}}function eK(J,Q,$,W,Z){let K=1-J;return K*K*K*Q+3*K*K*J*$+3*K*J*J*W+J*J*J*Z}function nX(J,Q,$,W,Z){let K=1-J;return 3*K*K*($-Q)+6*K*J*(W-$)+3*J*J*(Z-W)}function sX(J,Q,$,W,Z){let K=(J-Q)/(Z-Q);for(let H=0;H<8;H++){let Y=eK(K,Q,$,W,Z)-J;if(Math.abs(Y)<0.0000000001)break;let X=nX(K,Q,$,W,Z);if(Math.abs(X)<0.0000000001)break;K=Math.max(0,Math.min(1,K-Y/X))}return K}class iJ{constructor(J,Q,$,W){if(J===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(Q===void 0||Q.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+J);this.name=J,this.times=h9(Q,this.TimeBufferType),this.values=h9($,this.ValueBufferType),this.setInterpolation(W||this.DefaultInterpolation)}static toJSON(J){let Q=J.constructor,$;if(Q.toJSON!==this.toJSON)$=Q.toJSON(J);else{$={name:J.name,times:h9(J.times,Array),values:h9(J.values,Array)};let W=J.getInterpolation();if(W!==J.DefaultInterpolation)$.interpolation=W;if(r8(J.settings))$.settings={inTangents:h9(J.settings.inTangents,Array),outTangents:h9(J.settings.outTangents,Array)}}return $.type=J.ValueTypeName,$}InterpolantFactoryMethodDiscrete(J){return new XW(this.times,this.values,this.getValueSize(),J)}InterpolantFactoryMethodLinear(J){return new YW(this.times,this.values,this.getValueSize(),J)}InterpolantFactoryMethodSmooth(J){return new HW(this.times,this.values,this.getValueSize(),J)}InterpolantFactoryMethodBezier(J){let Q=new UW(this.times,this.values,this.getValueSize(),J);if(this.settings)Q.inTangents=this.settings.inTangents,Q.outTangents=this.settings.outTangents;return Q}setInterpolation(J){let Q;switch(J){case 2300:Q=this.InterpolantFactoryMethodDiscrete;break;case 2301:Q=this.InterpolantFactoryMethodLinear;break;case 2302:Q=this.InterpolantFactoryMethodSmooth;break;case 2303:Q=this.InterpolantFactoryMethodBezier;break}if(Q===void 0){let $="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(J!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error($);return w0("KeyframeTrack:",$),this}return this.createInterpolant=Q,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return 2300;case this.InterpolantFactoryMethodLinear:return 2301;case this.InterpolantFactoryMethodSmooth:return 2302;case this.InterpolantFactoryMethodBezier:return 2303}}getValueSize(){return this.values.length/this.times.length}shift(J){if(J!==0){let Q=this.times;for(let $=0,W=Q.length;$!==W;++$)Q[$]+=J;if(r8(this.settings))kZ(this.settings.inTangents,J),kZ(this.settings.outTangents,J)}return this}scale(J){if(J!==1){let Q=this.times;for(let $=0,W=Q.length;$!==W;++$)Q[$]*=J;if(r8(this.settings))LZ(this.settings.inTangents,J),LZ(this.settings.outTangents,J)}return this}trim(J,Q){let $=this.times,W=$.length,Z=0,K=W-1;while(Z!==W&&$[Z]<J)++Z;while(K!==-1&&$[K]>Q)--K;if(++K,Z!==0||K!==W){if(Z>=K)K=Math.max(K,1),Z=K-1;let H=this.getValueSize();this.times=$.slice(Z,K),this.values=this.values.slice(Z*H,K*H)}return this}validate(){let J=!0,Q=this.getValueSize();if(Q-Math.floor(Q)!==0)p0("KeyframeTrack: Invalid value size in track.",this),J=!1;let $=this.times,W=this.values,Z=$.length;if(Z===0)p0("KeyframeTrack: Track is empty.",this),J=!1;let K=null;for(let H=0;H!==Z;H++){let Y=$[H];if(typeof Y==="number"&&isNaN(Y)){p0("KeyframeTrack: Time is not a valid number.",this,H,Y),J=!1;break}if(K!==null&&K>Y){p0("KeyframeTrack: Out of order keys.",this,H,Y,K),J=!1;break}K=Y}if(W!==void 0){if(IY(W))for(let H=0,Y=W.length;H!==Y;++H){let X=W[H];if(isNaN(X)){p0("KeyframeTrack: Value is not a valid number.",this,H,X),J=!1;break}}}return J}optimize(){let J=this.times.slice(),Q=this.values.slice(),$=this.getValueSize(),W=this.getInterpolation()===2302,Z=J.length-1,K=1;for(let H=1;H<Z;++H){let Y=!1,X=J[H],U=J[H+1];if(X!==U&&(H!==1||X!==J[0]))if(!W){let G=H*$,E=G-$,N=G+$;for(let q=0;q!==$;++q){let R=Q[G+q];if(R!==Q[E+q]||R!==Q[N+q]){Y=!0;break}}}else Y=!0;if(Y){if(H!==K){J[K]=J[H];let G=H*$,E=K*$;for(let N=0;N!==$;++N)Q[E+N]=Q[G+N]}++K}}if(Z>0){J[K]=J[Z];for(let H=Z*$,Y=K*$,X=0;X!==$;++X)Q[Y+X]=Q[H+X];++K}if(K!==J.length)this.times=J.slice(0,K),this.values=Q.slice(0,K*$);else this.times=J,this.values=Q;return this}clone(){let J=this.times.slice(),Q=this.values.slice(),W=new this.constructor(this.name,J,Q);if(W.createInterpolant=this.createInterpolant,r8(this.settings))W.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()};return W}}function kZ(J,Q){for(let $=0,W=J.length;$!==W;$+=2)J[$]+=Q}function LZ(J,Q){for(let $=0,W=J.length;$!==W;$+=2)J[$]*=Q}iJ.prototype.ValueTypeName="";iJ.prototype.TimeBufferType=Float32Array;iJ.prototype.ValueBufferType=Float32Array;iJ.prototype.DefaultInterpolation=2301;class u9 extends iJ{constructor(J,Q,$){super(J,Q,$)}}u9.prototype.ValueTypeName="bool";u9.prototype.ValueBufferType=Array;u9.prototype.DefaultInterpolation=2300;u9.prototype.InterpolantFactoryMethodLinear=void 0;u9.prototype.InterpolantFactoryMethodSmooth=void 0;class T6 extends iJ{constructor(J,Q,$,W){super(J,Q,$,W)}}T6.prototype.ValueTypeName="color";class R7 extends iJ{constructor(J,Q,$,W){super(J,Q,$,W)}}R7.prototype.ValueTypeName="number";class GW extends N8{constructor(J,Q,$,W){super(J,Q,$,W)}interpolate_(J,Q,$,W){let Z=this.resultBuffer,K=this.sampleValues,H=this.valueSize,Y=($-Q)/(W-Q),X=J*H;for(let U=X+H;X!==U;X+=4)C9.slerpFlat(Z,0,K,X-H,K,X,Y);return Z}}class M7 extends iJ{constructor(J,Q,$,W){super(J,Q,$,W)}InterpolantFactoryMethodLinear(J){return new GW(this.times,this.values,this.getValueSize(),J)}}M7.prototype.ValueTypeName="quaternion";M7.prototype.InterpolantFactoryMethodSmooth=void 0;class c9 extends iJ{constructor(J,Q,$){super(J,Q,$)}}c9.prototype.ValueTypeName="string";c9.prototype.ValueBufferType=Array;c9.prototype.DefaultInterpolation=2300;c9.prototype.InterpolantFactoryMethodLinear=void 0;c9.prototype.InterpolantFactoryMethodSmooth=void 0;class S6 extends iJ{constructor(J,Q,$,W){super(J,Q,$,W)}}S6.prototype.ValueTypeName="vector";class JH{constructor(J="",Q=-1,$=[],W=2500){if(this.name=J,this.tracks=$,this.duration=Q,this.blendMode=W,this.uuid=H9(),this.userData={},this.duration<0)this.resetDuration()}static parse(J){let Q=[],$=J.tracks,W=1/(J.fps||1);for(let K=0,H=$.length;K!==H;++K)Q.push(oX($[K]).scale(W));let Z=new this(J.name,J.duration,Q,J.blendMode);return Z.uuid=J.uuid,Z.userData=JSON.parse(J.userData||"{}"),Z}static toJSON(J){let Q=[],$=J.tracks,W={name:J.name,duration:J.duration,tracks:Q,uuid:J.uuid,blendMode:J.blendMode,userData:JSON.stringify(J.userData)};for(let Z=0,K=$.length;Z!==K;++Z)Q.push(iJ.toJSON($[Z]));return W}static CreateFromMorphTargetSequence(J,Q,$,W){let Z=Q.length,K=[];for(let H=0;H<Z;H++){let Y=[],X=[];Y.push((H+Z-1)%Z,H,(H+1)%Z),X.push(0,1,0);let U=uX(Y);if(Y=MZ(Y,1,U),X=MZ(X,1,U),!W&&Y[0]===0)Y.push(Z),X.push(X[0]);K.push(new R7(".morphTargetInfluences["+Q[H].name+"]",Y,X).scale(1/$))}return new this(J,-1,K)}static findByName(J,Q){let $=J;if(!Array.isArray(J)){let W=J;$=W.geometry&&W.geometry.animations||W.animations}for(let W=0;W<$.length;W++)if($[W].name===Q)return $[W];return null}static CreateClipsFromMorphTargetSequences(J,Q,$){let W={},Z=/^([\w-]*?)([\d]+)$/;for(let H=0,Y=J.length;H<Y;H++){let X=J[H],U=X.name.match(Z);if(U&&U.length>1){let G=U[1],E=W[G];if(!E)W[G]=E=[];E.push(X)}}let K=[];for(let H in W)K.push(this.CreateFromMorphTargetSequence(H,W[H],Q,$));return K}resetDuration(){let J=this.tracks,Q=0;for(let $=0,W=J.length;$!==W;++$){let Z=this.tracks[$];Q=Math.max(Q,Z.times[Z.times.length-1])}return this.duration=Q,this}trim(){for(let J=0;J<this.tracks.length;J++)this.tracks[J].trim(0,this.duration);return this}validate(){let J=!0;for(let Q=0;Q<this.tracks.length;Q++)J=J&&this.tracks[Q].validate();return J}optimize(){for(let J=0;J<this.tracks.length;J++)this.tracks[J].optimize();return this}clone(){let J=[];for(let $=0;$<this.tracks.length;$++)J.push(this.tracks[$].clone());let Q=new this.constructor(this.name,this.duration,J,this.blendMode);return Q.userData=JSON.parse(JSON.stringify(this.userData)),Q}toJSON(){return this.constructor.toJSON(this)}}function iX(J){switch(J.toLowerCase()){case"scalar":case"double":case"float":case"number":case"integer":return R7;case"vector":case"vector2":case"vector3":case"vector4":return S6;case"color":return T6;case"quaternion":return M7;case"bool":case"boolean":return u9;case"string":return c9}throw new Error("THREE.KeyframeTrack: Unsupported typeName: "+J)}function oX(J){if(J.type===void 0)throw new Error("THREE.KeyframeTrack: track type undefined, can not parse");let Q=iX(J.type);if(J.times===void 0){let W=[],Z=[];cX(J.keys,W,Z,"value"),J.times=W,J.values=Z}let $;if(Q.parse!==void 0)$=Q.parse(J);else $=new Q(J.name,J.times,J.values,J.interpolation);if(r8(J.settings))$.settings={inTangents:h9(J.settings.inTangents,Float32Array),outTangents:h9(J.settings.outTangents,Float32Array)};return $}var G9={enabled:!1,files:{},add:function(J,Q){if(this.enabled===!1)return;if(VZ(J))return;this.files[J]=Q},get:function(J){if(this.enabled===!1)return;if(VZ(J))return;return this.files[J]},remove:function(J){delete this.files[J]},clear:function(){this.files={}}};function VZ(J){try{let Q=J.slice(J.indexOf(":")+1);return new URL(Q).protocol==="blob:"}catch(Q){return!1}}class NW{constructor(J,Q,$){let W=this,Z=!1,K=0,H=0,Y=void 0,X=[];this.onStart=void 0,this.onLoad=J,this.onProgress=Q,this.onError=$,this._abortController=null,this.itemStart=function(U){if(H++,Z===!1){if(W.onStart!==void 0)W.onStart(U,K,H)}Z=!0},this.itemEnd=function(U){if(K++,W.onProgress!==void 0)W.onProgress(U,K,H);if(K===H){if(Z=!1,W.onLoad!==void 0)W.onLoad()}},this.itemError=function(U){if(W.onError!==void 0)W.onError(U)},this.resolveURL=function(U){if(U=U.normalize("NFC"),Y)return Y(U);return U},this.setURLModifier=function(U){return Y=U,this},this.addHandler=function(U,G){return X.push(U,G),this},this.removeHandler=function(U){let G=X.indexOf(U);if(G!==-1)X.splice(G,2);return this},this.getHandler=function(U){for(let G=0,E=X.length;G<E;G+=2){let N=X[G],q=X[G+1];if(N.global)N.lastIndex=0;if(N.test(U))return q}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){if(!this._abortController)this._abortController=new AbortController;return this._abortController}}var QH=new NW;class n9{constructor(J){if(this.manager=J!==void 0?J:QH,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__!=="undefined")__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(J,Q){let $=this;return new Promise(function(W,Z){$.load(J,W,Q,Z)})}parse(){}setCrossOrigin(J){return this.crossOrigin=J,this}setWithCredentials(J){return this.withCredentials=J,this}setPath(J){return this.path=J,this}setResourcePath(J){return this.resourcePath=J,this}setRequestHeader(J){return this.requestHeader=J,this}setPriority(J){return this.priority=J,this}setCache(J){return this.cache=J,this}abort(){return this}}n9.DEFAULT_MATERIAL_NAME="__DEFAULT";var I9={};class $H extends Error{constructor(J,Q){super(J);this.response=Q}}class EW extends n9{constructor(J){super(J);this.mimeType="",this.responseType="",this._abortController=new AbortController}load(J,Q,$,W){if(J===void 0)J="";if(this.path!==void 0)J=this.path+J;J=this.manager.resolveURL(J);let Z=G9.get(`file:${J}`);if(Z!==void 0){this.manager.itemStart(J),setTimeout(()=>{if(Q)Q(Z);this.manager.itemEnd(J)},0);return}if(I9[J]!==void 0){I9[J].push({onLoad:Q,onProgress:$,onError:W});return}I9[J]=[],I9[J].push({onLoad:Q,onProgress:$,onError:W});let K=new Request(J,{headers:new Headers(this.requestHeader),credentials:this.withCredentials?"include":"same-origin",priority:this.priority,cache:this.cache,signal:typeof AbortSignal.any==="function"?AbortSignal.any([this._abortController.signal,this.manager.abortController.signal]):this._abortController.signal}),H=this.mimeType,Y=this.responseType;fetch(K).then((X)=>{if(X.status===200||X.status===0){if(X.status===0)w0("FileLoader: HTTP Status 0 received.");if(typeof ReadableStream==="undefined"||X.body===void 0||X.body.getReader===void 0)return X;let U=I9[J],G=X.body.getReader(),E=X.headers.get("X-File-Size")||X.headers.get("Content-Length"),N=E?parseInt(E):0,q=N!==0,R=0,V=new ReadableStream({start(F){D();function D(){G.read().then(({done:I,value:z})=>{if(I)F.close();else{R+=z.byteLength;let L=new ProgressEvent("progress",{lengthComputable:q,loaded:R,total:N});for(let _=0,P=U.length;_<P;_++){let O=U[_];if(O.onProgress)O.onProgress(L)}F.enqueue(z),D()}},(I)=>{F.error(I)})}}});return new Response(V)}else throw new $H(`fetch for "${X.url}" responded with ${X.status}: ${X.statusText}`,X)}).then((X)=>{switch(Y){case"arraybuffer":return X.arrayBuffer();case"blob":return X.blob();case"document":return X.text().then((U)=>{return new DOMParser().parseFromString(U,H)});case"json":return X.json();default:if(H==="")return X.text();else{let G=/charset="?([^;"\s]*)"?/i.exec(H),E=G&&G[1]?G[1].toLowerCase():void 0,N=new TextDecoder(E);return X.arrayBuffer().then((q)=>N.decode(q))}}}).then((X)=>{G9.add(`file:${J}`,X);let U=I9[J];delete I9[J];for(let G=0,E=U.length;G<E;G++){let N=U[G];if(N.onLoad)N.onLoad(X)}}).catch((X)=>{let U=I9[J];if(U===void 0)throw this.manager.itemError(J),X;delete I9[J];for(let G=0,E=U.length;G<E;G++){let N=U[G];if(N.onError)N.onError(X)}this.manager.itemError(J)}).finally(()=>{this.manager.itemEnd(J)}),this.manager.itemStart(J)}setResponseType(J){return this.responseType=J,this}setMimeType(J){return this.mimeType=J,this}abort(){return this._abortController.abort(),this._abortController=new AbortController,this}}class WH extends n9{constructor(J){super(J)}load(J,Q,$,W){let Z=this,K=[],H=new m$,Y=new EW(this.manager);Y.setPriority(this.priority),Y.setCache(this.cache),Y.setPath(this.path),Y.setResponseType("arraybuffer"),Y.setRequestHeader(this.requestHeader),Y.setWithCredentials(Z.withCredentials);let X=0;function U(G){Y.load(J[G],function(E){let N=Z.parse(E,!0);if(K[G]={width:N.width,height:N.height,format:N.format,mipmaps:N.mipmaps},X+=1,X===6){if(N.mipmapCount===1)H.minFilter=1006;if(H.image=K,H.format=N.format,H.needsUpdate=!0,Q)Q(H)}},$,W)}if(Array.isArray(J))for(let G=0,E=J.length;G<E;++G)U(G);else Y.load(J,function(G){let E=Z.parse(G,!0);if(E.isCubemap){let N=E.mipmaps.length/E.mipmapCount;for(let q=0;q<N;q++){K[q]={mipmaps:[]};for(let R=0;R<E.mipmapCount;R++)K[q].mipmaps.push(E.mipmaps[q*E.mipmapCount+R]),K[q].format=E.format,K[q].width=E.width,K[q].height=E.height}H.image=K}else H.image.width=E.width,H.image.height=E.height,H.mipmaps=E.mipmaps;if(E.mipmapCount===1)H.minFilter=1006;if(H.format=E.format,H.needsUpdate=!0,Q)Q(H)},$,W);return H}}var I8=new WeakMap;class qW extends n9{constructor(J){super(J)}load(J,Q,$,W){if(this.path!==void 0)J=this.path+J;J=this.manager.resolveURL(J);let Z=this,K=G9.get(`image:${J}`);if(K!==void 0){if(K.complete===!0)Z.manager.itemStart(J),setTimeout(function(){if(Q)Q(K);Z.manager.itemEnd(J)},0);else{let G=I8.get(K);if(G===void 0)G=[],I8.set(K,G);G.push({onLoad:Q,onError:W})}return K}let H=S8("img");function Y(){if(U(),Q)Q(this);let G=I8.get(this)||[];for(let E=0;E<G.length;E++){let N=G[E];if(N.onLoad)N.onLoad(this)}I8.delete(this),Z.manager.itemEnd(J)}function X(G){if(U(),W)W(G);G9.remove(`image:${J}`);let E=I8.get(this)||[];for(let N=0;N<E.length;N++){let q=E[N];if(q.onError)q.onError(G)}I8.delete(this),Z.manager.itemError(J),Z.manager.itemEnd(J)}function U(){H.removeEventListener("load",Y,!1),H.removeEventListener("error",X,!1)}if(H.addEventListener("load",Y,!1),H.addEventListener("error",X,!1),J.slice(0,5)!=="data:"){if(this.crossOrigin!==void 0)H.crossOrigin=this.crossOrigin}return G9.add(`image:${J}`,H),Z.manager.itemStart(J),H.fetchPriority=this.priority,H.src=J,H}}class ZH extends n9{constructor(J){super(J)}load(J,Q,$,W){let Z=new BJ,K=new qW(this.manager);return K.setPriority(this.priority),K.setCache(this.cache),K.setCrossOrigin(this.crossOrigin),K.setPath(this.path),K.load(J,function(H){if(Z.image=H,Z.needsUpdate=!0,Q!==void 0)Q(Z)},$,W),Z}}class E8 extends OJ{static registerNode(J){this.prototype._lightNode=J}constructor(J,Q=1){super();this.isLight=!0,this.type="Light",this.color=new g0(J),this.intensity=Q}copy(J,Q){return super.copy(J,Q),this.color.copy(J.color),this.intensity=J.intensity,this}toJSON(J){let Q=super.toJSON(J);return Q.object.color=this.color.getHex(),Q.object.intensity=this.intensity,Q}}class KH extends E8{constructor(J,Q,$){super(J,$);this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(OJ.DEFAULT_UP),this.updateMatrix(),this.groundColor=new g0(Q)}copy(J,Q){return super.copy(J,Q),this.groundColor.copy(J.groundColor),this}toJSON(J){let Q=super.toJSON(J);return Q.object.groundColor=this.groundColor.getHex(),Q}}var OQ=new s0,BZ=new v,zZ=new v;class k7{constructor(J){this.camera=J,this.intensity=1,this.bias=0,this.biasNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new X0(512,512),this.mapType=1009,this.map=null,this.mapPass=null,this.matrix=new s0,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new x9,this._frameExtents=new X0(1,1),this._viewportCount=1,this._viewports=[new GJ(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(J){let Q=this.camera;BZ.setFromMatrixPosition(J.matrixWorld),Q.position.copy(BZ),zZ.setFromMatrixPosition(J.target.matrixWorld),Q.lookAt(zZ),Q.updateMatrixWorld(),this._updateMatrix(Q,this.matrix,this._frustum)}_updateMatrix(J,Q,$,W){OQ.multiplyMatrices(J.projectionMatrix,J.matrixWorldInverse),$.setFromProjectionMatrix(OQ,J.coordinateSystem,J.reversedDepth);let Z=this._frameExtents,K=W?W.z/Z.x:1,H=W?W.w/Z.y:1,Y=W?W.x/Z.x:0,X=W?W.y/Z.y:0;if(J.coordinateSystem===2001||J.reversedDepth)Q.set(0.5*K,0,0,0.5*K+Y,0,0.5*H,0,0.5*H+X,0,0,1,0,0,0,0,1);else Q.set(0.5*K,0,0,0.5*K+Y,0,0.5*H,0,0.5*H+X,0,0,0.5,0.5,0,0,0,1);Q.multiply(OQ)}getViewport(J){return this._viewports[J]}getFrameExtents(){return this._frameExtents}dispose(){if(this.map)this.map.dispose();if(this.mapPass)this.mapPass.dispose()}copy(J){return this.camera=J.camera.clone(),this.intensity=J.intensity,this.bias=J.bias,this.radius=J.radius,this.autoUpdate=J.autoUpdate,this.needsUpdate=J.needsUpdate,this.normalBias=J.normalBias,this.blurSamples=J.blurSamples,this.mapSize.copy(J.mapSize),this.mapType=J.mapType,this.biasNode=J.biasNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let J={};return J.intensity=this.intensity,J.bias=this.bias,J.normalBias=this.normalBias,J.radius=this.radius,J.blurSamples=this.blurSamples,J.mapSize=this.mapSize.toArray(),J.mapType=this.mapType,J.camera=this.camera.toJSON(!1).object,delete J.camera.matrix,J}}var J6=new v,Q6=new C9,X9=new v;class j6 extends OJ{constructor(){super();this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new s0,this.projectionMatrix=new s0,this.projectionMatrixInverse=new s0,this.coordinateSystem=2000,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(J,Q){return super.copy(J,Q),this.matrixWorldInverse.copy(J.matrixWorldInverse),this.projectionMatrix.copy(J.projectionMatrix),this.projectionMatrixInverse.copy(J.projectionMatrixInverse),this.coordinateSystem=J.coordinateSystem,this}getWorldDirection(J){return super.getWorldDirection(J).negate()}updateMatrixWorld(J){if(super.updateMatrixWorld(J),this.matrixWorld.decompose(J6,Q6,X9),X9.x===1&&X9.y===1&&X9.z===1)this.matrixWorldInverse.copy(this.matrixWorld).invert();else this.matrixWorldInverse.compose(J6,Q6,X9.set(1,1,1)).invert()}updateWorldMatrix(J,Q,$=!1){if(super.updateWorldMatrix(J,Q,$),this.matrixWorld.decompose(J6,Q6,X9),X9.x===1&&X9.y===1&&X9.z===1)this.matrixWorldInverse.copy(this.matrixWorld).invert();else this.matrixWorldInverse.compose(J6,Q6,X9.set(1,1,1)).invert()}clone(){return new this.constructor().copy(this)}}var f9=new v,IZ=new X0,AZ=new X0;class pJ extends j6{constructor(J=50,Q=1,$=0.1,W=2000){super();this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=J,this.zoom=1,this.near=$,this.far=W,this.focus=10,this.aspect=Q,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(J,Q){return super.copy(J,Q),this.fov=J.fov,this.zoom=J.zoom,this.near=J.near,this.far=J.far,this.focus=J.focus,this.aspect=J.aspect,this.view=J.view===null?null:Object.assign({},J.view),this.filmGauge=J.filmGauge,this.filmOffset=J.filmOffset,this}setFocalLength(J){let Q=0.5*this.getFilmHeight()/J;this.fov=W8*2*Math.atan(Q),this.updateProjectionMatrix()}getFocalLength(){let J=Math.tan(t8*0.5*this.fov);return 0.5*this.getFilmHeight()/J}getEffectiveFOV(){return W8*2*Math.atan(Math.tan(t8*0.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(J,Q,$){f9.set(-1,-1,0.5).applyMatrix4(this.projectionMatrixInverse),Q.set(f9.x,f9.y).multiplyScalar(-J/f9.z),f9.set(1,1,0.5).applyMatrix4(this.projectionMatrixInverse),$.set(f9.x,f9.y).multiplyScalar(-J/f9.z)}getViewSize(J,Q){return this.getViewBounds(J,IZ,AZ),Q.subVectors(AZ,IZ)}setViewOffset(J,Q,$,W,Z,K){if(this.aspect=J/Q,this.view===null)this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1};this.view.enabled=!0,this.view.fullWidth=J,this.view.fullHeight=Q,this.view.offsetX=$,this.view.offsetY=W,this.view.width=Z,this.view.height=K,this.updateProjectionMatrix()}clearViewOffset(){if(this.view!==null)this.view.enabled=!1;this.updateProjectionMatrix()}updateProjectionMatrix(){let J=this.near,Q=J*Math.tan(t8*0.5*this.fov)/this.zoom,$=2*Q,W=this.aspect*$,Z=-0.5*W,K=this.view;if(this.view!==null&&this.view.enabled){let{fullWidth:Y,fullHeight:X}=K;Z+=K.offsetX*W/Y,Q-=K.offsetY*$/X,W*=K.width/Y,$*=K.height/X}let H=this.filmOffset;if(H!==0)Z+=J*H/this.getFilmWidth();this.projectionMatrix.makePerspective(Z,Z+W,Q,Q-$,J,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(J){let Q=super.toJSON(J);if(Q.object.fov=this.fov,Q.object.zoom=this.zoom,Q.object.near=this.near,Q.object.far=this.far,Q.object.focus=this.focus,Q.object.aspect=this.aspect,this.view!==null)Q.object.view=Object.assign({},this.view);return Q.object.filmGauge=this.filmGauge,Q.object.filmOffset=this.filmOffset,Q}}class HH extends k7{constructor(){super(new pJ(50,1,0.5,500));this.isSpotLightShadow=!0,this.focus=1,this.aspect=1}updateMatrices(J){let Q=this.camera,$=W8*2*J.angle*this.focus,W=this.mapSize.width/this.mapSize.height*this.aspect,Z=J.distance||Q.far;if($!==Q.fov||W!==Q.aspect||Z!==Q.far)Q.fov=$,Q.aspect=W,Q.far=Z,Q.updateProjectionMatrix();super.updateMatrices(J)}copy(J){return super.copy(J),this.focus=J.focus,this.aspect=J.aspect,this}toJSON(){let J=super.toJSON();return J.focus=this.focus,J.aspect=this.aspect,J}}class YH extends E8{constructor(J,Q,$=0,W=Math.PI/3,Z=0,K=2){super(J,Q);this.isSpotLight=!0,this.type="SpotLight",this.position.copy(OJ.DEFAULT_UP),this.updateMatrix(),this.target=new OJ,this.distance=$,this.angle=W,this.penumbra=Z,this.decay=K,this.map=null,this.shadow=new HH}get power(){return this.intensity*Math.PI}set power(J){this.intensity=J/Math.PI}dispose(){super.dispose(),this.shadow.dispose()}copy(J,Q){return super.copy(J,Q),this.distance=J.distance,this.angle=J.angle,this.penumbra=J.penumbra,this.decay=J.decay,this.target=J.target.clone(),this.map=J.map,this.shadow=J.shadow.clone(),this}toJSON(J){let Q=super.toJSON(J);if(Q.object.distance=this.distance,Q.object.angle=this.angle,Q.object.decay=this.decay,Q.object.penumbra=this.penumbra,Q.object.target=this.target.uuid,this.map&&this.map.isTexture)Q.object.map=this.map.toJSON(J).uuid;return Q.object.shadow=this.shadow.toJSON(),Q}}class XH extends k7{constructor(){super(new pJ(90,1,0.5,500));this.isPointLightShadow=!0}}class UH extends E8{constructor(J,Q,$=0,W=2){super(J,Q);this.isPointLight=!0,this.type="PointLight",this.distance=$,this.decay=W,this.shadow=new XH}get power(){return this.intensity*4*Math.PI}set power(J){this.intensity=J/(4*Math.PI)}dispose(){super.dispose(),this.shadow.dispose()}copy(J,Q){return super.copy(J,Q),this.distance=J.distance,this.decay=J.decay,this.shadow=J.shadow.clone(),this}toJSON(J){let Q=super.toJSON(J);return Q.object.distance=this.distance,Q.object.decay=this.decay,Q.object.shadow=this.shadow.toJSON(),Q}}class y6 extends j6{constructor(J=-1,Q=1,$=1,W=-1,Z=0.1,K=2000){super();this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=J,this.right=Q,this.top=$,this.bottom=W,this.near=Z,this.far=K,this.updateProjectionMatrix()}copy(J,Q){return super.copy(J,Q),this.left=J.left,this.right=J.right,this.top=J.top,this.bottom=J.bottom,this.near=J.near,this.far=J.far,this.zoom=J.zoom,this.view=J.view===null?null:Object.assign({},J.view),this}setViewOffset(J,Q,$,W,Z,K){if(this.view===null)this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1};this.view.enabled=!0,this.view.fullWidth=J,this.view.fullHeight=Q,this.view.offsetX=$,this.view.offsetY=W,this.view.width=Z,this.view.height=K,this.updateProjectionMatrix()}clearViewOffset(){if(this.view!==null)this.view.enabled=!1;this.updateProjectionMatrix()}updateProjectionMatrix(){let J=(this.right-this.left)/(2*this.zoom),Q=(this.top-this.bottom)/(2*this.zoom),$=(this.right+this.left)/2,W=(this.top+this.bottom)/2,Z=$-J,K=$+J,H=W+Q,Y=W-Q;if(this.view!==null&&this.view.enabled){let X=(this.right-this.left)/this.view.fullWidth/this.zoom,U=(this.top-this.bottom)/this.view.fullHeight/this.zoom;Z+=X*this.view.offsetX,K=Z+X*this.view.width,H-=U*this.view.offsetY,Y=H-U*this.view.height}this.projectionMatrix.makeOrthographic(Z,K,H,Y,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(J){let Q=super.toJSON(J);if(Q.object.zoom=this.zoom,Q.object.left=this.left,Q.object.right=this.right,Q.object.top=this.top,Q.object.bottom=this.bottom,Q.object.near=this.near,Q.object.far=this.far,this.view!==null)Q.object.view=Object.assign({},this.view);return Q}}class GH extends k7{constructor(){super(new y6(-5,5,5,-5,0.5,500));this.isDirectionalLightShadow=!0}}class NH extends E8{constructor(J,Q){super(J,Q);this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(OJ.DEFAULT_UP),this.updateMatrix(),this.target=new OJ,this.shadow=new GH}dispose(){super.dispose(),this.shadow.dispose()}copy(J){return super.copy(J),this.target=J.target.clone(),this.shadow=J.shadow.clone(),this}toJSON(J){let Q=super.toJSON(J);return Q.object.shadow=this.shadow.toJSON(),Q.object.target=this.target.uuid,Q}}class EH extends E8{constructor(J,Q){super(J,Q);this.isAmbientLight=!0,this.type="AmbientLight"}}class qH{static extractUrlBase(J){let Q=J.lastIndexOf("/");if(Q===-1)return"./";return J.slice(0,Q+1)}static resolveURL(J,Q){if(typeof J!=="string"||J==="")return"";if(/^https?:\/\//i.test(Q)&&/^\//.test(J))Q=Q.replace(/(^https?:\/\/[^\/]+).*/i,"$1");if(/^(https?:)?\/\//i.test(J))return J;if(/^data:.*,.*$/i.test(J))return J;if(/^blob:.*$/i.test(J))return J;return Q+J}}class FH extends zJ{constructor(){super();this.isInstancedBufferGeometry=!0,this.type="InstancedBufferGeometry",this.instanceCount=1/0}copy(J){return super.copy(J),this.instanceCount=J.instanceCount,this}toJSON(){let J=super.toJSON();return J.instanceCount=this.instanceCount,J.isInstancedBufferGeometry=!0,J}}var RQ=new WeakMap;class DH extends n9{constructor(J){super(J);if(this.isImageBitmapLoader=!0,typeof createImageBitmap==="undefined")w0("ImageBitmapLoader: createImageBitmap() not supported.");if(typeof fetch==="undefined")w0("ImageBitmapLoader: fetch() not supported.");this.options={premultiplyAlpha:"none"},this._abortController=new AbortController}setOptions(J){return this.options=J,this}load(J,Q,$,W){if(J===void 0)J="";if(this.path!==void 0)J=this.path+J;J=this.manager.resolveURL(J);let Z=this,K=G9.get(`image-bitmap:${J}`);if(K!==void 0){if(Z.manager.itemStart(J),K.then){K.then((X)=>{if(RQ.has(K)===!0){if(W)W(RQ.get(K));Z.manager.itemError(J),Z.manager.itemEnd(J)}else{if(Q)Q(X);Z.manager.itemEnd(J)}});return}setTimeout(function(){if(Q)Q(K);Z.manager.itemEnd(J)},0);return}let H={};H.credentials=this.withCredentials||this.crossOrigin!=="anonymous"?"include":"same-origin",H.headers=this.requestHeader,H.priority=this.priority,H.cache=this.cache,H.signal=typeof AbortSignal.any==="function"?AbortSignal.any([this._abortController.signal,this.manager.abortController.signal]):this._abortController.signal;let Y=fetch(J,H).then(function(X){return X.blob()}).then(function(X){return createImageBitmap(X,Object.assign({},Z.options,{colorSpaceConversion:"none"}))}).then(function(X){if(G9.add(`image-bitmap:${J}`,X),Q)Q(X);return Z.manager.itemEnd(J),X}).catch(function(X){if(W)W(X);RQ.set(Y,X),G9.remove(`image-bitmap:${J}`),Z.manager.itemError(J),Z.manager.itemEnd(J)});G9.add(`image-bitmap:${J}`,Y),Z.manager.itemStart(J)}abort(){return this._abortController.abort(),this._abortController=new AbortController,this}}var A8=-90,_8=1;class L7 extends OJ{constructor(J,Q,$){super();this.type="CubeCamera",this.renderTarget=$,this.coordinateSystem=null,this.activeMipmapLevel=0;let W=new pJ(A8,_8,J,Q);W.layers=this.layers,this.add(W);let Z=new pJ(A8,_8,J,Q);Z.layers=this.layers,this.add(Z);let K=new pJ(A8,_8,J,Q);K.layers=this.layers,this.add(K);let H=new pJ(A8,_8,J,Q);H.layers=this.layers,this.add(H);let Y=new pJ(A8,_8,J,Q);Y.layers=this.layers,this.add(Y);let X=new pJ(A8,_8,J,Q);X.layers=this.layers,this.add(X)}updateCoordinateSystem(){let J=this.coordinateSystem,Q=this.children.concat(),[$,W,Z,K,H,Y]=Q;for(let X of Q)this.remove(X);if(J===2000)$.up.set(0,1,0),$.lookAt(1,0,0),W.up.set(0,1,0),W.lookAt(-1,0,0),Z.up.set(0,0,-1),Z.lookAt(0,1,0),K.up.set(0,0,1),K.lookAt(0,-1,0),H.up.set(0,1,0),H.lookAt(0,0,1),Y.up.set(0,1,0),Y.lookAt(0,0,-1);else if(J===2001)$.up.set(0,-1,0),$.lookAt(-1,0,0),W.up.set(0,-1,0),W.lookAt(1,0,0),Z.up.set(0,0,1),Z.lookAt(0,1,0),K.up.set(0,0,-1),K.lookAt(0,-1,0),H.up.set(0,-1,0),H.lookAt(0,0,1),Y.up.set(0,-1,0),Y.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+J);for(let X of Q)this.add(X),X.updateMatrixWorld()}update(J,Q){if(this.parent===null)this.updateMatrixWorld();let{renderTarget:$,activeMipmapLevel:W}=this;if(this.coordinateSystem!==J.coordinateSystem)this.coordinateSystem=J.coordinateSystem,this.updateCoordinateSystem();let[Z,K,H,Y,X,U]=this.children,G=J.getRenderTarget(),E=J.getActiveCubeFace(),N=J.getActiveMipmapLevel(),q=J.xr.enabled;J.xr.enabled=!1;let R=$.texture.mipmapsAutoUpdate;$.texture.mipmapsAutoUpdate=!1;let V=!1;if(J.isWebGLRenderer===!0)V=J.state.buffers.depth.getReversed();else V=J.reversedDepthBuffer;if(J.setRenderTarget($,0,W),V&&J.autoClear===!1)J.clearDepth();if(J.render(Q,Z),J.setRenderTarget($,1,W),V&&J.autoClear===!1)J.clearDepth();if(J.render(Q,K),J.setRenderTarget($,2,W),V&&J.autoClear===!1)J.clearDepth();if(J.render(Q,H),J.setRenderTarget($,3,W),V&&J.autoClear===!1)J.clearDepth();if(J.render(Q,Y),J.setRenderTarget($,4,W),V&&J.autoClear===!1)J.clearDepth();if(J.render(Q,X),$.texture.mipmapsAutoUpdate=R,J.setRenderTarget($,5,W),V&&J.autoClear===!1)J.clearDepth();J.render(Q,U),J.setRenderTarget(G,E,N),J.xr.enabled=q,$.texture.needsPMREMUpdate=!0}}class FW extends pJ{constructor(J=[]){super();this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=J,this.perCameraFrustumCulled=!1}}var DW="\\[\\]\\.:\\/",aX=new RegExp("["+DW+"]","g"),OW="[^"+DW+"]",rX="[^"+DW.replace("\\.","")+"]",tX=/((?:WC+[\/:])*)/.source.replace("WC",OW),eX=/(WCOD+)?/.source.replace("WCOD",rX),JU=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",OW),QU=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",OW),$U=new RegExp("^"+tX+eX+JU+QU+"$"),WU=["material","materials","bones","map"];class OH{constructor(J,Q,$){let W=$||YJ.parseTrackName(Q);this._targetGroup=J,this._bindings=J.subscribe_(Q,W)}getValue(J,Q){this.bind();let $=this._targetGroup.nCachedObjects_,W=this._bindings[$];if(W!==void 0)W.getValue(J,Q)}setValue(J,Q){let $=this._bindings;for(let W=this._targetGroup.nCachedObjects_,Z=$.length;W!==Z;++W)$[W].setValue(J,Q)}bind(){let J=this._bindings;for(let Q=this._targetGroup.nCachedObjects_,$=J.length;Q!==$;++Q)J[Q].bind()}unbind(){let J=this._bindings;for(let Q=this._targetGroup.nCachedObjects_,$=J.length;Q!==$;++Q)J[Q].unbind()}}class YJ{constructor(J,Q,$){this.path=Q,this.parsedPath=$||YJ.parseTrackName(Q),this.node=YJ.findNode(J,this.parsedPath.nodeName),this.rootNode=J,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(J,Q,$){if(!(J&&J.isAnimationObjectGroup))return new YJ(J,Q,$);else return new YJ.Composite(J,Q,$)}static sanitizeNodeName(J){return J.replace(/\s/g,"_").replace(aX,"")}static parseTrackName(J){let Q=$U.exec(J);if(Q===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+J);let $={nodeName:Q[2],objectName:Q[3],objectIndex:Q[4],propertyName:Q[5],propertyIndex:Q[6]},W=$.nodeName&&$.nodeName.lastIndexOf(".");if(W!==void 0&&W!==-1){let Z=$.nodeName.substring(W+1);if(WU.indexOf(Z)!==-1)$.nodeName=$.nodeName.substring(0,W),$.objectName=Z}if($.propertyName===null||$.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+J);return $}static findNode(J,Q){if(Q===void 0||Q===""||Q==="."||Q===-1||Q===J.name||Q===J.uuid)return J;if(J.skeleton){let $=J.skeleton.getBoneByName(Q);if($!==void 0)return $}if(J.children){let $=function(Z){for(let K=0;K<Z.length;K++){let H=Z[K];if(H.name===Q||H.uuid===Q)return H;let Y=$(H.children);if(Y)return Y}return null},W=$(J.children);if(W)return W}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(J,Q){J[Q]=this.targetObject[this.propertyName]}_getValue_array(J,Q){let $=this.resolvedProperty;for(let W=0,Z=$.length;W!==Z;++W)J[Q++]=$[W]}_getValue_arrayElement(J,Q){J[Q]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(J,Q){this.resolvedProperty.toArray(J,Q)}_setValue_direct(J,Q){this.targetObject[this.propertyName]=J[Q]}_setValue_direct_setNeedsUpdate(J,Q){this.targetObject[this.propertyName]=J[Q],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(J,Q){this.targetObject[this.propertyName]=J[Q],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(J,Q){let $=this.resolvedProperty;for(let W=0,Z=$.length;W!==Z;++W)$[W]=J[Q++]}_setValue_array_setNeedsUpdate(J,Q){let $=this.resolvedProperty;for(let W=0,Z=$.length;W!==Z;++W)$[W]=J[Q++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(J,Q){let $=this.resolvedProperty;for(let W=0,Z=$.length;W!==Z;++W)$[W]=J[Q++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(J,Q){this.resolvedProperty[this.propertyIndex]=J[Q]}_setValue_arrayElement_setNeedsUpdate(J,Q){this.resolvedProperty[this.propertyIndex]=J[Q],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(J,Q){this.resolvedProperty[this.propertyIndex]=J[Q],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(J,Q){this.resolvedProperty.fromArray(J,Q)}_setValue_fromArray_setNeedsUpdate(J,Q){this.resolvedProperty.fromArray(J,Q),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(J,Q){this.resolvedProperty.fromArray(J,Q),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(J,Q){this.bind(),this.getValue(J,Q)}_setValue_unbound(J,Q){this.bind(),this.setValue(J,Q)}bind(){let J=this.node,Q=this.parsedPath,$=Q.objectName,W=Q.propertyName,Z=Q.propertyIndex;if(!J)J=YJ.findNode(this.rootNode,Q.nodeName),this.node=J;if(this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!J){w0("PropertyBinding: No target node found for track: "+this.path+".");return}if($){let X=Q.objectIndex;switch($){case"materials":if(!J.material){p0("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!J.material.materials){p0("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}J=J.material.materials;break;case"bones":if(!J.skeleton){p0("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}J=J.skeleton.bones;for(let U=0;U<J.length;U++)if(J[U].name===X){X=U;break}break;case"map":if("map"in J){J=J.map;break}if(!J.material){p0("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!J.material.map){p0("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}J=J.material.map;break;default:if(J[$]===void 0){p0("PropertyBinding: Can not bind to objectName of node undefined.",this);return}J=J[$]}if(X!==void 0){if(J[X]===void 0){p0("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,J);return}J=J[X]}}let K=J[W];if(K===void 0){let X=Q.nodeName;p0("PropertyBinding: Trying to update property for track: "+X+"."+W+" but it wasn't found.",J);return}let H=this.Versioning.None;if(this.targetObject=J,J.isMaterial===!0)H=this.Versioning.NeedsUpdate;else if(J.isObject3D===!0)H=this.Versioning.MatrixWorldNeedsUpdate;let Y=this.BindingType.Direct;if(Z!==void 0){if(W==="morphTargetInfluences"){if(!J.geometry){p0("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!J.geometry.morphAttributes){p0("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}if(J.morphTargetDictionary[Z]!==void 0)Z=J.morphTargetDictionary[Z]}Y=this.BindingType.ArrayElement,this.resolvedProperty=K,this.propertyIndex=Z}else if(K.fromArray!==void 0&&K.toArray!==void 0)Y=this.BindingType.HasFromToArray,this.resolvedProperty=K;else if(Array.isArray(K))Y=this.BindingType.EntireArray,this.resolvedProperty=K;else this.propertyName=W;this.getValue=this.GetterByBindingType[Y],this.setValue=this.SetterByBindingTypeAndVersioning[Y][H]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}}YJ.Composite=OH;YJ.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};YJ.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};YJ.prototype.GetterByBindingType=[YJ.prototype._getValue_direct,YJ.prototype._getValue_array,YJ.prototype._getValue_arrayElement,YJ.prototype._getValue_toArray];YJ.prototype.SetterByBindingTypeAndVersioning=[[YJ.prototype._setValue_direct,YJ.prototype._setValue_direct_setNeedsUpdate,YJ.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[YJ.prototype._setValue_array,YJ.prototype._setValue_array_setNeedsUpdate,YJ.prototype._setValue_array_setMatrixWorldNeedsUpdate],[YJ.prototype._setValue_arrayElement,YJ.prototype._setValue_arrayElement_setNeedsUpdate,YJ.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[YJ.prototype._setValue_fromArray,YJ.prototype._setValue_fromArray_setNeedsUpdate,YJ.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var sE=new Float32Array(1);class RH extends v${constructor(J,Q,$=1){super(J,Q);this.isInstancedInterleavedBuffer=!0,this.meshPerAttribute=$}copy(J){return super.copy(J),this.meshPerAttribute=J.meshPerAttribute,this}clone(J){let Q=super.clone(J);return Q.meshPerAttribute=this.meshPerAttribute,Q}toJSON(J){let Q=super.toJSON(J);return Q.isInstancedInterleavedBuffer=!0,Q.meshPerAttribute=this.meshPerAttribute,Q}}var _Z=new s0;class MH{constructor(J,Q,$=0,W=1/0){this.ray=new U8(J,Q),this.near=$,this.far=W,this.camera=null,this.layers=new E7,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(J,Q){this.ray.set(J,Q)}setFromCamera(J,Q){if(Q.isPerspectiveCamera)this.ray.origin.setFromMatrixPosition(Q.matrixWorld),this.ray.direction.set(J.x,J.y,0.5).unproject(Q).sub(this.ray.origin).normalize(),this.camera=Q;else if(Q.isOrthographicCamera)this.ray.origin.set(J.x,J.y,Q.projectionMatrix.elements[14]).unproject(Q),this.ray.direction.set(0,0,-1).transformDirection(Q.matrixWorld),this.camera=Q;else p0("Raycaster: Unsupported camera type: "+Q.type)}setFromXRController(J){return _Z.identity().extractRotation(J.matrixWorld),this.ray.origin.setFromMatrixPosition(J.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(_Z),this}intersectObject(J,Q=!0,$=[]){return zQ(J,this,$,Q),$.sort(PZ),$}intersectObjects(J,Q=!0,$=[]){for(let W=0,Z=J.length;W<Z;W++)zQ(J[W],this,$,Q);return $.sort(PZ),$}}function PZ(J,Q){return J.distance-Q.distance}function zQ(J,Q,$,W){let Z=!0;if(J.layers.test(Q.layers)){if(J.raycast(Q,$)===!1)Z=!1}if(Z===!0&&W===!0){let K=J.children;for(let H=0,Y=K.length;H<Y;H++)zQ(K[H],Q,$,!0)}}class kH{constructor(J=1,Q=0,$=0){this.radius=J,this.phi=Q,this.theta=$}set(J,Q,$){return this.radius=J,this.phi=Q,this.theta=$,this}copy(J){return this.radius=J.radius,this.phi=J.phi,this.theta=J.theta,this}makeSafe(){return this.phi=m0(this.phi,0.000001,Math.PI-0.000001),this}setFromVector3(J){return this.setFromCartesianCoords(J.x,J.y,J.z)}setFromCartesianCoords(J,Q,$){if(this.radius=Math.sqrt(J*J+Q*Q+$*$),this.radius===0)this.theta=0,this.phi=0;else this.theta=Math.atan2(J,$),this.phi=Math.acos(m0(Q/this.radius,-1,1));return this}clone(){return new this.constructor().copy(this)}}class LH{static{this.prototype.isMatrix2=!0}constructor(J,Q,$,W){if(this.elements=[1,0,0,1],J!==void 0)this.set(J,Q,$,W)}identity(){return this.set(1,0,0,1),this}fromArray(J,Q=0){for(let $=0;$<4;$++)this.elements[$]=J[$+Q];return this}set(J,Q,$,W){let Z=this.elements;return Z[0]=J,Z[2]=Q,Z[1]=$,Z[3]=W,this}}var CZ=new X0;class VH{constructor(J=new X0(1/0,1/0),Q=new X0(-1/0,-1/0)){this.isBox2=!0,this.min=J,this.max=Q}set(J,Q){return this.min.copy(J),this.max.copy(Q),this}setFromPoints(J){this.makeEmpty();for(let Q=0,$=J.length;Q<$;Q++)this.expandByPoint(J[Q]);return this}setFromCenterAndSize(J,Q){let $=CZ.copy(Q).multiplyScalar(0.5);return this.min.copy(J).sub($),this.max.copy(J).add($),this}clone(){return new this.constructor().copy(this)}copy(J){return this.min.copy(J.min),this.max.copy(J.max),this}makeEmpty(){return this.min.x=this.min.y=1/0,this.max.x=this.max.y=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y}getCenter(J){return this.isEmpty()?J.set(0,0):J.addVectors(this.min,this.max).multiplyScalar(0.5)}getSize(J){return this.isEmpty()?J.set(0,0):J.subVectors(this.max,this.min)}expandByPoint(J){return this.min.min(J),this.max.max(J),this}expandByVector(J){return this.min.sub(J),this.max.add(J),this}expandByScalar(J){return this.min.addScalar(-J),this.max.addScalar(J),this}containsPoint(J){return J.x>=this.min.x&&J.x<=this.max.x&&J.y>=this.min.y&&J.y<=this.max.y}containsBox(J){return this.min.x<=J.min.x&&J.max.x<=this.max.x&&this.min.y<=J.min.y&&J.max.y<=this.max.y}getParameter(J,Q){return Q.set((J.x-this.min.x)/(this.max.x-this.min.x),(J.y-this.min.y)/(this.max.y-this.min.y))}intersectsBox(J){return J.max.x>=this.min.x&&J.min.x<=this.max.x&&J.max.y>=this.min.y&&J.min.y<=this.max.y}clampPoint(J,Q){return Q.copy(J).clamp(this.min,this.max)}distanceToPoint(J){return this.clampPoint(J,CZ).distanceTo(J)}intersect(J){if(this.min.max(J.min),this.max.min(J.max),this.isEmpty())this.makeEmpty();return this}union(J){return this.min.min(J.min),this.max.max(J.max),this}translate(J){return this.min.add(J),this.max.add(J),this}equals(J){return J.min.equals(this.min)&&J.max.equals(this.max)}}var wZ=new v,$6=new v,P8=new v,C8=new v,MQ=new v,ZU=new v,KU=new v;class BH{constructor(J=new v,Q=new v){this.start=J,this.end=Q}set(J,Q){return this.start.copy(J),this.end.copy(Q),this}copy(J){return this.start.copy(J.start),this.end.copy(J.end),this}getCenter(J){return J.addVectors(this.start,this.end).multiplyScalar(0.5)}delta(J){return J.subVectors(this.end,this.start)}distanceSq(){return this.start.distanceToSquared(this.end)}distance(){return this.start.distanceTo(this.end)}at(J,Q){return this.delta(Q).multiplyScalar(J).add(this.start)}closestPointToPointParameter(J,Q){wZ.subVectors(J,this.start),$6.subVectors(this.end,this.start);let $=$6.dot($6);if($===0)return 0;let Z=$6.dot(wZ)/$;if(Q)Z=m0(Z,0,1);return Z}closestPointToPoint(J,Q,$){let W=this.closestPointToPointParameter(J,Q);return this.delta($).multiplyScalar(W).add(this.start)}distanceSqToLine3(J,Q=ZU,$=KU){let Z,K,H=this.start,Y=J.start,X=this.end,U=J.end;P8.subVectors(X,H),C8.subVectors(U,Y),MQ.subVectors(H,Y);let G=P8.dot(P8),E=C8.dot(C8),N=C8.dot(MQ);if(G<=0.00000000000000010000000000000001&&E<=0.00000000000000010000000000000001)return Q.copy(H),$.copy(Y),Q.distanceToSquared($);if(G<=0.00000000000000010000000000000001)Z=0,K=N/E,K=m0(K,0,1);else{let q=P8.dot(MQ);if(E<=0.00000000000000010000000000000001)K=0,Z=m0(-q/G,0,1);else{let R=P8.dot(C8),V=G*E-R*R;if(V!==0)Z=m0((R*N-q*E)/V,0,1);else Z=0;if(K=(R*Z+N)/E,K<0)K=0,Z=m0(-q/G,0,1);else if(K>1)K=1,Z=m0((R-q)/G,0,1)}}return Q.copy(H).addScaledVector(P8,Z),$.copy(Y).addScaledVector(C8,K),Q.distanceToSquared($)}applyMatrix4(J){return this.start.applyMatrix4(J),this.end.applyMatrix4(J),this}equals(J){return J.start.equals(this.start)&&J.end.equals(this.end)}clone(){return new this.constructor().copy(this)}}class zH extends F9{constructor(J,Q=null){super();this.object=J,this.domElement=Q,this.enabled=!0,this.state=-1,this.keys={},this.mouseButtons={LEFT:null,MIDDLE:null,RIGHT:null},this.touches={ONE:null,TWO:null}}connect(J){if(this.domElement!==null)this.disconnect();this.domElement=J}disconnect(){}dispose(){}update(){}}function RW(J,Q,$,W){let Z=HU(W);switch($){case 1021:return J*Q;case 1028:return J*Q/Z.components*Z.byteLength;case 1029:return J*Q/Z.components*Z.byteLength;case 1030:return J*Q*2/Z.components*Z.byteLength;case 1031:return J*Q*2/Z.components*Z.byteLength;case 1022:return J*Q*3/Z.components*Z.byteLength;case 1023:return J*Q*4/Z.components*Z.byteLength;case 1033:return J*Q*4/Z.components*Z.byteLength;case 33776:case 33777:return Math.floor((J+3)/4)*Math.floor((Q+3)/4)*8;case 33778:case 33779:return Math.floor((J+3)/4)*Math.floor((Q+3)/4)*16;case 35841:case 35843:return Math.max(J,16)*Math.max(Q,8)/4;case 35840:case 35842:return Math.max(J,8)*Math.max(Q,8)/2;case 36196:case 37492:case 37488:case 37489:return Math.floor((J+3)/4)*Math.floor((Q+3)/4)*8;case 37496:case 37490:case 37491:return Math.floor((J+3)/4)*Math.floor((Q+3)/4)*16;case 37808:return Math.floor((J+3)/4)*Math.floor((Q+3)/4)*16;case 37809:return Math.floor((J+4)/5)*Math.floor((Q+3)/4)*16;case 37810:return Math.floor((J+4)/5)*Math.floor((Q+4)/5)*16;case 37811:return Math.floor((J+5)/6)*Math.floor((Q+4)/5)*16;case 37812:return Math.floor((J+5)/6)*Math.floor((Q+5)/6)*16;case 37813:return Math.floor((J+7)/8)*Math.floor((Q+4)/5)*16;case 37814:return Math.floor((J+7)/8)*Math.floor((Q+5)/6)*16;case 37815:return Math.floor((J+7)/8)*Math.floor((Q+7)/8)*16;case 37816:return Math.floor((J+9)/10)*Math.floor((Q+4)/5)*16;case 37817:return Math.floor((J+9)/10)*Math.floor((Q+5)/6)*16;case 37818:return Math.floor((J+9)/10)*Math.floor((Q+7)/8)*16;case 37819:return Math.floor((J+9)/10)*Math.floor((Q+9)/10)*16;case 37820:return Math.floor((J+11)/12)*Math.floor((Q+9)/10)*16;case 37821:return Math.floor((J+11)/12)*Math.floor((Q+11)/12)*16;case 36492:case 36494:case 36495:return Math.ceil(J/4)*Math.ceil(Q/4)*16;case 36283:case 36284:return Math.ceil(J/4)*Math.ceil(Q/4)*8;case 36285:case 36286:return Math.ceil(J/4)*Math.ceil(Q/4)*16}throw new Error(`Unable to determine texture byte length for ${$} format.`)}function HU(J){switch(J){case 1009:case 1010:return{byteLength:1,components:1};case 1012:case 1011:case 1016:return{byteLength:2,components:1};case 1017:case 1018:return{byteLength:2,components:4};case 1014:case 1013:case 1015:return{byteLength:4,components:1};case 35902:case 35899:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${J}.`)}if(typeof __THREE_DEVTOOLS__!=="undefined")__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"187"}}));if(typeof window!=="undefined")if(window.__THREE__)w0("WARNING: Multiple instances of Three.js being imported.");else window.__THREE__="187";function cH(){let J=null,Q=!1,$=null,W=null;function Z(K,H){W=J.requestAnimationFrame(Z),$(K,H)}return{start:function(){if(Q===!0)return;if($===null)return;if(J===null)return;W=J.requestAnimationFrame(Z),Q=!0},stop:function(){if(J!==null)J.cancelAnimationFrame(W);Q=!1},setAnimationLoop:function(K){$=K},setContext:function(K){J=K}}}function YU(J){let Q=new WeakMap;function $(Y,X){let{array:U,usage:G}=Y,E=U.byteLength,N=J.createBuffer();J.bindBuffer(X,N),J.bufferData(X,U,G),Y.onUploadCallback();let q;if(U instanceof Float32Array)q=J.FLOAT;else if(typeof Float16Array!=="undefined"&&U instanceof Float16Array)q=J.HALF_FLOAT;else if(U instanceof Uint16Array)if(Y.isFloat16BufferAttribute)q=J.HALF_FLOAT;else q=J.UNSIGNED_SHORT;else if(U instanceof Int16Array)q=J.SHORT;else if(U instanceof Uint32Array)q=J.UNSIGNED_INT;else if(U instanceof Int32Array)q=J.INT;else if(U instanceof Int8Array)q=J.BYTE;else if(U instanceof Uint8Array)q=J.UNSIGNED_BYTE;else if(U instanceof Uint8ClampedArray)q=J.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+U);return{buffer:N,type:q,bytesPerElement:U.BYTES_PER_ELEMENT,version:Y.version,size:E}}function W(Y,X,U){let{array:G,updateRanges:E}=X;if(J.bindBuffer(U,Y),E.length===0)J.bufferSubData(U,0,G);else{E.sort((q,R)=>q.start-R.start);let N=0;for(let q=1;q<E.length;q++){let R=E[N],V=E[q];if(V.start<=R.start+R.count+1)R.count=Math.max(R.count,V.start+V.count-R.start);else++N,E[N]=V}E.length=N+1;for(let q=0,R=E.length;q<R;q++){let V=E[q];J.bufferSubData(U,V.start*G.BYTES_PER_ELEMENT,G,V.start,V.count)}X.clearUpdateRanges()}X.onUploadCallback()}function Z(Y){if(Y.isInterleavedBufferAttribute)Y=Y.data;return Q.get(Y)}function K(Y){if(Y.isInterleavedBufferAttribute)Y=Y.data;let X=Q.get(Y);if(X)J.deleteBuffer(X.buffer),Q.delete(Y)}function H(Y,X){if(Y.isInterleavedBufferAttribute)Y=Y.data;if(Y.isGLBufferAttribute){let G=Q.get(Y);if(!G||G.version<Y.version)Q.set(Y,{buffer:Y.buffer,type:Y.type,bytesPerElement:Y.elementSize,version:Y.version});return}let U=Q.get(Y);if(U===void 0)Q.set(Y,$(Y,X));else if(U.version<Y.version){if(U.size!==Y.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");W(U.buffer,Y,X),U.version=Y.version}}return{get:Z,remove:K,update:H}}var XU=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,UU=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,GU=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,NU=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,EU=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,qU=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,FU=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,DU=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,OU=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,RU=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,MU=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,kU=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,LU=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,VU=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,BU=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,zU=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,IU=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,AU=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,_U=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,PU=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,CU=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,wU=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,TU=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,SU=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,jU=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,yU=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,vU=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,fU=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,hU=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,bU="gl_FragColor = linearToOutputTexel( gl_FragColor );",xU=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,gU=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,pU=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,mU=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,lU=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,dU=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,uU=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,cU=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,nU=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,sU=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,iU=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,oU=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,aU=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,rU=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,tU=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif
#include <lightprobes_pars_fragment>`,eU=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					vec3 bentNormal = cross( bitangent, viewDir );
					bentNormal = normalize( cross( bentNormal, bitangent ) );
					bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
					return getIBLRetroRadiance( viewDir, bentNormal, roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,JG=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,QG=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,$G=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,WG=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,ZG=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,KG=`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = texture2D( ltc_1, uvClearcoat );
			vec4 t2Clearcoat = texture2D( ltc_2, uvClearcoat );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness ) * RECIPROCAL_PI;
 	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 totalScatteringDielectric = singleScatteringDielectric + multiScatteringDielectric;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuse = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness ) * ( 1.0 - totalScatteringDielectric );
	#else
		vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
	#endif
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	vec3 indirectSpecular = radiance * singleScattering;
	indirectSpecular += multiScattering * cosineWeightedIrradiance;
	vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
		indirectDiffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
	reflectedLight.indirectDiffuse += indirectDiffuse;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,HG=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,YG=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			iblIrradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,XG=`#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,UG=`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5;
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = texture( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ) );
	vec4 s1 = texture( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ) );
	vec4 s2 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s3 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s4 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s5 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s6 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ) );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,GG=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,NG=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,EG=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,qG=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,FG=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,DG=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,OG=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,RG=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,MG=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,kG=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,LG=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,VG=`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,BG=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,zG=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,IG=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,AG=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,_G=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,PG=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,CG=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,wG=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,TG=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,SG=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,jG=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,yG=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,vG=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,fG=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,hG=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,bG=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,xG=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,gG=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,pG=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,mG=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,lG=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,dG=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = texture2D( shadowMap, shadowCoord.xy ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = texture2D( shadowMap, shadowCoord.xy ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureCube( shadowMap, bd3D ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,uG=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,cG=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,nG=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,sG=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,iG=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,oG=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,aG=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,rG=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,tG=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,eG=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,JN=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,QN=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,$N=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,WN=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,ZN=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,KN=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,HN=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,YN=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,XN=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,UN=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,GN=`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec4 texColor = textureCube( envMap, backgroundRotation * vWorldDirection );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,NN=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,EN=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,qN=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,FN=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,DN=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,ON=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,RN=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,MN=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,kN=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,LN=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,VN=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,BN=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,zN=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,IN=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,AN=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,_N=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,PN=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,CN=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,wN=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,TN=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,SN=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,jN=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,yN=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,vN=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,fN=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,hN=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,bN=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,xN=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,gN=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,pN=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,o0={alphahash_fragment:XU,alphahash_pars_fragment:UU,alphamap_fragment:GU,alphamap_pars_fragment:NU,alphatest_fragment:EU,alphatest_pars_fragment:qU,aomap_fragment:FU,aomap_pars_fragment:DU,batching_pars_vertex:OU,batching_vertex:RU,begin_vertex:MU,beginnormal_vertex:kU,bsdfs:LU,iridescence_fragment:VU,bumpmap_pars_fragment:BU,clipping_planes_fragment:zU,clipping_planes_pars_fragment:IU,clipping_planes_pars_vertex:AU,clipping_planes_vertex:_U,color_fragment:PU,color_pars_fragment:CU,color_pars_vertex:wU,color_vertex:TU,common:SU,defaultnormal_vertex:jU,displacementmap_pars_vertex:yU,displacementmap_vertex:vU,emissivemap_fragment:fU,emissivemap_pars_fragment:hU,colorspace_fragment:bU,colorspace_pars_fragment:xU,envmap_fragment:gU,envmap_common_pars_fragment:pU,envmap_pars_fragment:mU,envmap_pars_vertex:lU,envmap_physical_pars_fragment:eU,envmap_vertex:dU,fog_vertex:uU,fog_pars_vertex:cU,fog_fragment:nU,fog_pars_fragment:sU,gradientmap_pars_fragment:iU,lightmap_pars_fragment:oU,lights_lambert_fragment:aU,lights_lambert_pars_fragment:rU,lights_pars_begin:tU,lights_toon_fragment:JG,lights_toon_pars_fragment:QG,lights_phong_fragment:$G,lights_phong_pars_fragment:WG,lights_physical_fragment:ZG,lights_physical_pars_fragment:KG,lights_fragment_begin:HG,lights_fragment_maps:YG,lights_fragment_end:XG,lightprobes_pars_fragment:UG,logdepthbuf_fragment:GG,logdepthbuf_pars_fragment:NG,logdepthbuf_pars_vertex:EG,logdepthbuf_vertex:qG,map_fragment:FG,map_pars_fragment:DG,map_particle_fragment:OG,map_particle_pars_fragment:RG,metalnessmap_fragment:MG,metalnessmap_pars_fragment:kG,morphinstance_vertex:LG,morphcolor_vertex:VG,morphnormal_vertex:BG,morphtarget_pars_vertex:zG,morphtarget_vertex:IG,normal_fragment_begin:AG,normal_fragment_maps:_G,normal_pars_fragment:PG,normal_pars_vertex:CG,normal_vertex:wG,normalmap_pars_fragment:TG,clearcoat_normal_fragment_begin:SG,clearcoat_normal_fragment_maps:jG,clearcoat_pars_fragment:yG,iridescence_pars_fragment:vG,opaque_fragment:fG,packing:hG,premultiplied_alpha_fragment:bG,project_vertex:xG,dithering_fragment:gG,dithering_pars_fragment:pG,roughnessmap_fragment:mG,roughnessmap_pars_fragment:lG,shadowmap_pars_fragment:dG,shadowmap_pars_vertex:uG,shadowmap_vertex:cG,shadowmask_pars_fragment:nG,skinbase_vertex:sG,skinning_pars_vertex:iG,skinning_vertex:oG,skinnormal_vertex:aG,specularmap_fragment:rG,specularmap_pars_fragment:tG,tonemapping_fragment:eG,tonemapping_pars_fragment:JN,transmission_fragment:QN,transmission_pars_fragment:$N,uv_pars_fragment:WN,uv_pars_vertex:ZN,uv_vertex:KN,worldpos_vertex:HN,background_vert:YN,background_frag:XN,backgroundCube_vert:UN,backgroundCube_frag:GN,cube_vert:NN,cube_frag:EN,depth_vert:qN,depth_frag:FN,distance_vert:DN,distance_frag:ON,equirect_vert:RN,equirect_frag:MN,linedashed_vert:kN,linedashed_frag:LN,meshbasic_vert:VN,meshbasic_frag:BN,meshlambert_vert:zN,meshlambert_frag:IN,meshmatcap_vert:AN,meshmatcap_frag:_N,meshnormal_vert:PN,meshnormal_frag:CN,meshphong_vert:wN,meshphong_frag:TN,meshphysical_vert:SN,meshphysical_frag:jN,meshtoon_vert:yN,meshtoon_frag:vN,points_vert:fN,points_frag:hN,shadow_vert:bN,shadow_frag:xN,sprite_vert:gN,sprite_frag:pN},O0={common:{diffuse:{value:new g0(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new d0},alphaMap:{value:null},alphaMapTransform:{value:new d0},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new d0}},envmap:{envMap:{value:null},envMapRotation:{value:new d0},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:0.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new d0}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new d0}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new d0},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new d0},normalScale:{value:new X0(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new d0},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new d0}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new d0}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new d0}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:0.00025},fogNear:{value:1},fogFar:{value:2000},fogColor:{value:new g0(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]}},points:{diffuse:{value:new g0(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new d0},alphaTest:{value:0},uvTransform:{value:new d0}},sprite:{diffuse:{value:new g0(16777215)},opacity:{value:1},center:{value:new X0(0.5,0.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new d0},alphaMap:{value:null},alphaMapTransform:{value:new d0},alphaTest:{value:0}}},O9={basic:{uniforms:fJ([O0.common,O0.specularmap,O0.envmap,O0.aomap,O0.lightmap,O0.fog]),vertexShader:o0.meshbasic_vert,fragmentShader:o0.meshbasic_frag},lambert:{uniforms:fJ([O0.common,O0.specularmap,O0.envmap,O0.aomap,O0.lightmap,O0.emissivemap,O0.bumpmap,O0.normalmap,O0.displacementmap,O0.fog,O0.lights,{emissive:{value:new g0(0)},envMapIntensity:{value:1}}]),vertexShader:o0.meshlambert_vert,fragmentShader:o0.meshlambert_frag},phong:{uniforms:fJ([O0.common,O0.specularmap,O0.envmap,O0.aomap,O0.lightmap,O0.emissivemap,O0.bumpmap,O0.normalmap,O0.displacementmap,O0.fog,O0.lights,{emissive:{value:new g0(0)},specular:{value:new g0(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:o0.meshphong_vert,fragmentShader:o0.meshphong_frag},standard:{uniforms:fJ([O0.common,O0.envmap,O0.aomap,O0.lightmap,O0.emissivemap,O0.bumpmap,O0.normalmap,O0.displacementmap,O0.roughnessmap,O0.metalnessmap,O0.fog,O0.lights,{emissive:{value:new g0(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:o0.meshphysical_vert,fragmentShader:o0.meshphysical_frag},toon:{uniforms:fJ([O0.common,O0.aomap,O0.lightmap,O0.emissivemap,O0.bumpmap,O0.normalmap,O0.displacementmap,O0.gradientmap,O0.fog,O0.lights,{emissive:{value:new g0(0)}}]),vertexShader:o0.meshtoon_vert,fragmentShader:o0.meshtoon_frag},matcap:{uniforms:fJ([O0.common,O0.bumpmap,O0.normalmap,O0.displacementmap,O0.fog,{matcap:{value:null}}]),vertexShader:o0.meshmatcap_vert,fragmentShader:o0.meshmatcap_frag},points:{uniforms:fJ([O0.points,O0.fog]),vertexShader:o0.points_vert,fragmentShader:o0.points_frag},dashed:{uniforms:fJ([O0.common,O0.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:o0.linedashed_vert,fragmentShader:o0.linedashed_frag},depth:{uniforms:fJ([O0.common,O0.displacementmap]),vertexShader:o0.depth_vert,fragmentShader:o0.depth_frag},normal:{uniforms:fJ([O0.common,O0.bumpmap,O0.normalmap,O0.displacementmap,{opacity:{value:1}}]),vertexShader:o0.meshnormal_vert,fragmentShader:o0.meshnormal_frag},sprite:{uniforms:fJ([O0.sprite,O0.fog]),vertexShader:o0.sprite_vert,fragmentShader:o0.sprite_frag},background:{uniforms:{uvTransform:{value:new d0},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:o0.background_vert,fragmentShader:o0.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new d0}},vertexShader:o0.backgroundCube_vert,fragmentShader:o0.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:o0.cube_vert,fragmentShader:o0.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:o0.equirect_vert,fragmentShader:o0.equirect_frag},distance:{uniforms:fJ([O0.common,O0.displacementmap,{referencePosition:{value:new v},nearDistance:{value:1},farDistance:{value:1000}}]),vertexShader:o0.distance_vert,fragmentShader:o0.distance_frag},shadow:{uniforms:fJ([O0.lights,O0.fog,{color:{value:new g0(0)},opacity:{value:1}}]),vertexShader:o0.shadow_vert,fragmentShader:o0.shadow_frag}};O9.physical={uniforms:fJ([O9.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new d0},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new d0},clearcoatNormalScale:{value:new X0(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new d0},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new d0},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new d0},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new d0},sheen:{value:0},sheenColor:{value:new g0(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new d0},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new d0},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new d0},transmissionSamplerSize:{value:new X0},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new d0},attenuationDistance:{value:0},attenuationColor:{value:new g0(0)},specularColor:{value:new g0(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new d0},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new d0},anisotropyVector:{value:new X0},anisotropyMap:{value:null},anisotropyMapTransform:{value:new d0}}]),vertexShader:o0.meshphysical_vert,fragmentShader:o0.meshphysical_frag};var v6={r:0,b:0,g:0},mN=new s0,nH=new d0;nH.set(-1,0,0,0,1,0,0,0,1);function lN(J,Q,$,W,Z,K){let H=new g0(0),Y=Z===!0?0:1,X,U,G=null,E=0,N=null;function q(I){let z=I.isScene===!0?I.background:null;if(z&&z.isTexture){let L=I.backgroundBlurriness>0;z=Q.get(z,L)}return z}function R(I){let z=!1,L=q(I);if(L===null)F(H,Y);else if(L&&L.isColor)F(L,1),z=!0;let _=J.xr.getEnvironmentBlendMode();if(_==="additive")$.buffers.color.setClear(0,0,0,1,K);else if(_==="alpha-blend")$.buffers.color.setClear(0,0,0,0,K);if(J.autoClear||z)$.buffers.depth.setTest(!0),$.buffers.depth.setMask(!0),$.buffers.color.setMask(!0),J.clear(J.autoClearColor,J.autoClearDepth,J.autoClearStencil)}function V(I,z){let L=q(z);if(L&&L.isCubeTexture){if(U===void 0)U=new dJ(new g8(1,1,1),new w9({name:"BackgroundCubeMaterial",uniforms:G8(O9.backgroundCube.uniforms),vertexShader:O9.backgroundCube.vertexShader,fragmentShader:O9.backgroundCube.fragmentShader,side:lJ,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),U.geometry.deleteAttribute("normal"),U.geometry.deleteAttribute("uv"),U.onBeforeRender=function(_,P,O){this.matrixWorld.copyPosition(O.matrixWorld)},Object.defineProperty(U.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),W.update(U);if(U.material.uniforms.envMap.value=L,U.material.uniforms.backgroundBlurriness.value=z.backgroundBlurriness,U.material.uniforms.backgroundIntensity.value=z.backgroundIntensity,U.material.uniforms.backgroundRotation.value.setFromMatrix4(mN.makeRotationFromEuler(z.backgroundRotation)).transpose(),L.isRenderTargetTexture===!1)U.material.uniforms.backgroundRotation.value.premultiply(nH);if(U.material.toneMapped=t0.getTransfer(L.colorSpace)!==EJ,G!==L||E!==L.version||N!==J.toneMapping)U.material.needsUpdate=!0,G=L,E=L.version,N=J.toneMapping;U.layers.enableAll(),I.unshift(U,U.geometry,U.material,0,0,null)}else if(L&&L.isTexture){if(X===void 0)X=new dJ(new O7(2,2),new w9({name:"BackgroundMaterial",uniforms:G8(O9.background.uniforms),vertexShader:O9.background.vertexShader,fragmentShader:O9.background.fragmentShader,side:f8,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),X.geometry.deleteAttribute("normal"),Object.defineProperty(X.material,"map",{get:function(){return this.uniforms.t2D.value}}),W.update(X);if(X.material.uniforms.t2D.value=L,X.material.uniforms.backgroundIntensity.value=z.backgroundIntensity,X.material.toneMapped=t0.getTransfer(L.colorSpace)!==EJ,L.matrixAutoUpdate===!0)L.updateMatrix();if(X.material.uniforms.uvTransform.value.copy(L.matrix),G!==L||E!==L.version||N!==J.toneMapping)X.material.needsUpdate=!0,G=L,E=L.version,N=J.toneMapping;X.layers.enableAll(),I.unshift(X,X.geometry,X.material,0,0,null)}}function F(I,z){I.getRGB(v6,QW(J)),$.buffers.color.setClear(v6.r,v6.g,v6.b,z,K)}function D(){if(U!==void 0)U.geometry.dispose(),U.material.dispose(),U=void 0;if(X!==void 0)X.geometry.dispose(),X.material.dispose(),X=void 0}return{getClearColor:function(){return H},setClearColor:function(I,z=1){H.set(I),Y=z,F(H,Y)},getClearAlpha:function(){return Y},setClearAlpha:function(I){Y=I,F(H,Y)},render:R,addToRenderList:V,dispose:D}}function dN(J,Q){let $=J.getParameter(J.MAX_VERTEX_ATTRIBS),W={},Z=N(null),K=Z,H=!1;function Y(S,p,r,C,c){let n=!1,x=E(S,C,r,p);if(K!==x)K=x,U(K.object);if(n=q(S,C,r,c),n)R(S,C,r,c);if(c!==null)Q.update(c,J.ELEMENT_ARRAY_BUFFER);if(n||H){if(H=!1,L(S,p,r,C),c!==null)J.bindBuffer(J.ELEMENT_ARRAY_BUFFER,Q.get(c).buffer)}}function X(){return J.createVertexArray()}function U(S){return J.bindVertexArray(S)}function G(S){return J.deleteVertexArray(S)}function E(S,p,r,C){let c=C.wireframe===!0,n=W[p.id];if(n===void 0)n={},W[p.id]=n;let x=S.isInstancedMesh===!0?S.id:0,Z0=n[x];if(Z0===void 0)Z0={},n[x]=Z0;let d=Z0[r.id];if(d===void 0)d={},Z0[r.id]=d;let a=d[c];if(a===void 0)a=N(X()),d[c]=a;return a}function N(S){let p=[],r=[],C=[];for(let c=0;c<$;c++)p[c]=0,r[c]=0,C[c]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:p,enabledAttributes:r,attributeDivisors:C,object:S,attributes:{},index:null}}function q(S,p,r,C){let c=K.attributes,n=p.attributes,x=0,Z0=r.getAttributes();for(let d in Z0)if(Z0[d].location>=0){let Q0=c[d],B0=n[d];if(B0===void 0){if(d==="instanceMatrix"&&S.instanceMatrix)B0=S.instanceMatrix;if(d==="instanceColor"&&S.instanceColor)B0=S.instanceColor}if(Q0===void 0)return!0;if(Q0.attribute!==B0)return!0;if(B0&&Q0.data!==B0.data)return!0;x++}if(K.attributesNum!==x)return!0;if(K.index!==C)return!0;return!1}function R(S,p,r,C){let c={},n=p.attributes,x=0,Z0=r.getAttributes();for(let d in Z0)if(Z0[d].location>=0){let Q0=n[d];if(Q0===void 0){if(d==="instanceMatrix"&&S.instanceMatrix)Q0=S.instanceMatrix;if(d==="instanceColor"&&S.instanceColor)Q0=S.instanceColor}let B0={};if(B0.attribute=Q0,Q0&&Q0.data)B0.data=Q0.data;c[d]=B0,x++}K.attributes=c,K.attributesNum=x,K.index=C}function V(){let S=K.newAttributes;for(let p=0,r=S.length;p<r;p++)S[p]=0}function F(S){D(S,0)}function D(S,p){let{newAttributes:r,enabledAttributes:C,attributeDivisors:c}=K;if(r[S]=1,C[S]===0)J.enableVertexAttribArray(S),C[S]=1;if(c[S]!==p)J.vertexAttribDivisor(S,p),c[S]=p}function I(){let{newAttributes:S,enabledAttributes:p}=K;for(let r=0,C=p.length;r<C;r++)if(p[r]!==S[r])J.disableVertexAttribArray(r),p[r]=0}function z(S,p,r,C,c,n,x){if(x===!0)J.vertexAttribIPointer(S,p,r,c,n);else J.vertexAttribPointer(S,p,r,C,c,n)}function L(S,p,r,C){V();let c=C.attributes,n=r.getAttributes(),x=p.defaultAttributeValues;for(let Z0 in n){let d=n[Z0];if(d.location>=0){let a=c[Z0];if(a===void 0){if(Z0==="instanceMatrix"&&S.instanceMatrix)a=S.instanceMatrix;if(Z0==="instanceColor"&&S.instanceColor)a=S.instanceColor}if(a!==void 0){let{normalized:Q0,itemSize:B0}=a,i=Q.get(a);if(i===void 0)continue;let{buffer:$0,type:I0,bytesPerElement:y0}=i,v0=I0===J.INT||I0===J.UNSIGNED_INT||a.gpuType===hQ;if(a.isInterleavedBufferAttribute){let L0=a.data,$J=L0.isInterleavedBuffer===!0?L0.stride:L0.itemSize,i0=a.offset;if(L0.isInstancedInterleavedBuffer||L0.isInstancedBufferAttribute){for(let x0=0;x0<d.locationSize;x0++)D(d.location+x0,L0.meshPerAttribute);if(S.isInstancedMesh!==!0&&C._maxInstanceCount===void 0)C._maxInstanceCount=L0.meshPerAttribute*L0.count}else for(let x0=0;x0<d.locationSize;x0++)F(d.location+x0);J.bindBuffer(J.ARRAY_BUFFER,$0);for(let x0=0;x0<d.locationSize;x0++)z(d.location+x0,B0/d.locationSize,I0,Q0,$J*y0,(i0+B0/d.locationSize*x0)*y0,v0)}else{if(a.isInstancedBufferAttribute){for(let L0=0;L0<d.locationSize;L0++)D(d.location+L0,a.meshPerAttribute);if(S.isInstancedMesh!==!0&&C._maxInstanceCount===void 0)C._maxInstanceCount=a.meshPerAttribute*a.count}else for(let L0=0;L0<d.locationSize;L0++)F(d.location+L0);J.bindBuffer(J.ARRAY_BUFFER,$0);for(let L0=0;L0<d.locationSize;L0++)z(d.location+L0,B0/d.locationSize,I0,Q0,B0*y0,B0/d.locationSize*L0*y0,v0)}}else if(x!==void 0){let Q0=x[Z0];if(Q0!==void 0)switch(Q0.length){case 2:J.vertexAttrib2fv(d.location,Q0);break;case 3:J.vertexAttrib3fv(d.location,Q0);break;case 4:J.vertexAttrib4fv(d.location,Q0);break;default:J.vertexAttrib1fv(d.location,Q0)}}}}I()}function _(){w();for(let S in W){let p=W[S];for(let r in p){let C=p[r];for(let c in C){let n=C[c];for(let x in n)G(n[x].object),delete n[x];delete C[c]}}delete W[S]}}function P(S){if(W[S.id]===void 0)return;let p=W[S.id];for(let r in p){let C=p[r];for(let c in C){let n=C[c];for(let x in n)G(n[x].object),delete n[x];delete C[c]}}delete W[S.id]}function O(S){for(let p in W){let r=W[p];for(let C in r){let c=r[C];if(c[S.id]===void 0)continue;let n=c[S.id];for(let x in n)G(n[x].object),delete n[x];delete c[S.id]}}}function B(S){for(let p in W){let r=W[p],C=S.isInstancedMesh===!0?S.id:0,c=r[C];if(c===void 0)continue;for(let n in c){let x=c[n];for(let Z0 in x)G(x[Z0].object),delete x[Z0];delete c[n]}if(delete r[C],Object.keys(r).length===0)delete W[p]}}function w(){if(f(),H=!0,K===Z)return;K=Z,U(K.object)}function f(){Z.geometry=null,Z.program=null,Z.wireframe=!1}return{setup:Y,reset:w,resetDefaultState:f,dispose:_,releaseStatesOfGeometry:P,releaseStatesOfObject:B,releaseStatesOfProgram:O,initAttributes:V,enableAttribute:F,disableUnusedAttributes:I}}function uN(J,Q,$){let W;function Z(X){W=X}function K(X,U){J.drawArrays(W,X,U),$.update(U,W,1)}function H(X,U,G){if(G===0)return;J.drawArraysInstanced(W,X,U,G),$.update(U,W,G)}function Y(X,U,G){if(G===0)return;Q.get("WEBGL_multi_draw").multiDrawArraysWEBGL(W,X,0,U,0,G);let N=0;for(let q=0;q<G;q++)N+=U[q];$.update(N,W,1)}this.setMode=Z,this.render=K,this.renderInstances=H,this.renderMultiDraw=Y}function cN(J,Q,$,W){let Z;function K(){if(Z!==void 0)return Z;if(Q.has("EXT_texture_filter_anisotropic")===!0){let O=Q.get("EXT_texture_filter_anisotropic");Z=J.getParameter(O.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else Z=0;return Z}function H(O){if(O!==P9&&W.convert(O)!==J.getParameter(J.IMPLEMENTATION_COLOR_READ_FORMAT))return!1;return!0}function Y(O){let B=O===q9&&(Q.has("EXT_color_buffer_half_float")||Q.has("EXT_color_buffer_float"));if(O!==K9&&O!==_9&&!B&&W.convert(O)!==J.getParameter(J.IMPLEMENTATION_COLOR_READ_TYPE))return!1;return!0}function X(O){if(O==="highp"){if(J.getShaderPrecisionFormat(J.VERTEX_SHADER,J.HIGH_FLOAT).precision>0&&J.getShaderPrecisionFormat(J.FRAGMENT_SHADER,J.HIGH_FLOAT).precision>0)return"highp";O="mediump"}if(O==="mediump"){if(J.getShaderPrecisionFormat(J.VERTEX_SHADER,J.MEDIUM_FLOAT).precision>0&&J.getShaderPrecisionFormat(J.FRAGMENT_SHADER,J.MEDIUM_FLOAT).precision>0)return"mediump"}return"lowp"}let U=$.precision!==void 0?$.precision:"highp",G=X(U);if(G!==U)w0("WebGLRenderer:",U,"not supported, using",G,"instead."),U=G;let E=$.reversedDepthBuffer===!0&&Q.has("EXT_clip_control"),N=$.logarithmicDepthBuffer===!0&&E===!1;if($.reversedDepthBuffer===!0&&E===!1)w0("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer.");if($.logarithmicDepthBuffer===!0&&E===!0)w0("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");let q=J.getParameter(J.MAX_TEXTURE_IMAGE_UNITS),R=J.getParameter(J.MAX_VERTEX_TEXTURE_IMAGE_UNITS),V=J.getParameter(J.MAX_TEXTURE_SIZE),F=J.getParameter(J.MAX_CUBE_MAP_TEXTURE_SIZE),D=J.getParameter(J.MAX_VERTEX_ATTRIBS),I=J.getParameter(J.MAX_VERTEX_UNIFORM_VECTORS),z=J.getParameter(J.MAX_VARYING_VECTORS),L=J.getParameter(J.MAX_FRAGMENT_UNIFORM_VECTORS),_=J.getParameter(J.MAX_SAMPLES),P=J.getParameter(J.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:K,getMaxPrecision:X,textureFormatReadable:H,textureTypeReadable:Y,precision:U,logarithmicDepthBuffer:N,reversedDepthBuffer:E,maxTextures:q,maxVertexTextures:R,maxTextureSize:V,maxCubemapSize:F,maxAttributes:D,maxVertexUniforms:I,maxVaryings:z,maxFragmentUniforms:L,maxSamples:_,samples:P}}function nN(J){let Q=this,$=null,W=0,Z=!1,K=!1,H=new U9,Y=new d0,X={value:null,needsUpdate:!1};this.uniform=X,this.numPlanes=0,this.numIntersection=0,this.init=function(E,N){let q=E.length!==0||N||W!==0||Z;return Z=N,W=E.length,q},this.beginShadows=function(){K=!0,G(null)},this.endShadows=function(){K=!1},this.setGlobalState=function(E,N){$=G(E,N,0)},this.setState=function(E,N,q){let{clippingPlanes:R,clipIntersection:V,clipShadows:F}=E,D=J.get(E);if(!Z||R===null||R.length===0||K&&!F)if(K)G(null);else U();else{let I=K?0:W,z=I*4,L=D.clippingState||null;X.value=L,L=G(R,N,z,q);for(let _=0;_!==z;++_)L[_]=$[_];D.clippingState=L,this.numIntersection=V?this.numPlanes:0,this.numPlanes+=I}};function U(){if(X.value!==$)X.value=$,X.needsUpdate=W>0;Q.numPlanes=W,Q.numIntersection=0}function G(E,N,q,R){let V=E!==null?E.length:0,F=null;if(V!==0){if(F=X.value,R!==!0||F===null){let D=q+V*4,I=N.matrixWorldInverse;if(Y.getNormalMatrix(I),F===null||F.length<D)F=new Float32Array(D);for(let z=0,L=q;z!==V;++z,L+=4)H.copy(E[z]).applyMatrix4(I,Y),H.normal.toArray(F,L),F[L+3]=H.constant}X.value=F,X.needsUpdate=!0}return Q.numPlanes=V,Q.numIntersection=0,F}}class b6 extends tJ{constructor(J=1,Q={}){super(J,J,Q);this.isWebGLCubeRenderTarget=!0;let $={width:J,height:J,depth:1},W=[$,$,$,$,$,$];this.texture=new B6(W),this._setTextureOptions(Q),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(J,Q){this.texture.type=Q.type,this.texture.colorSpace=Q.colorSpace,this.texture.generateMipmaps=Q.generateMipmaps,this.texture.minFilter=Q.minFilter,this.texture.magFilter=Q.magFilter;let $={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},W=new g8(5,5,5),Z=new w9({name:"CubemapFromEquirect",uniforms:G8($.uniforms),vertexShader:$.vertexShader,fragmentShader:$.fragmentShader,side:lJ,blending:K8});Z.uniforms.tEquirect.value=Q;let K=new dJ(W,Z),H=Q.minFilter;if(Q.minFilter===p9)Q.minFilter=rJ;return new L7(1,10,this).update(J,K),Q.minFilter=H,K.geometry.dispose(),K.material.dispose(),this}clear(J,Q=!0,$=!0,W=!0){let Z=J.getRenderTarget();for(let K=0;K<6;K++)J.setRenderTarget(this,K),J.clear(Q,$,W);J.setRenderTarget(Z)}}var IH=256,sN=3,iN=20,sH=256,iH=16,oN=3,aN=new v,rN=new g0;class h6{constructor(J){this._renderer=J,this._cubeSize=0,this._sourceTarget=null,this._cubeCamera=new L7(1,10,null),this._boxMesh=new dJ(new g8(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null,this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(J,Q=0,$=0.1,W=100,Z={}){let{size:K=256,position:H=aN}=Z,Y=this._renderer;this._setSize(K);let X=this._allocateTarget(),U=this._getSourceTarget(!0);if(Q>0)U.texture.mipmapsAutoUpdate=!1;let{autoClear:G,autoClearColor:E,autoClearDepth:N,autoClearStencil:q}=Y,R=J.background;if(Y.autoClear=!0,Y.autoClearColor=!0,Y.autoClearDepth=!0,Y.autoClearStencil=!0,R===null)J.background=Y.getClearColor(rN);let V=new L7($,W,U);if(V.position.copy(H),V.update(Y,J),Y.autoClear=G,Y.autoClearColor=E,Y.autoClearDepth=N,Y.autoClearStencil=q,J.background=R,Q>0)U.texture.mipmapsAutoUpdate=!0,this._blur(X,Q);return this._applyPMREM(X),X}fromEquirectangular(J,Q=null){return this._fromTexture(J,Q)}fromCubemap(J,Q=null){return this._fromTexture(J,Q)}compileCubemapShader(){if(this._cubemapMaterial===null)this._cubemapMaterial=PH(),this._compileMaterial(this._cubemapMaterial)}compileEquirectangularShader(){if(this._equirectMaterial===null)this._equirectMaterial=_H(),this._compileMaterial(this._equirectMaterial)}dispose(){if(this._sourceTarget!==null)this._sourceTarget.dispose();if(this._cubemapMaterial!==null)this._cubemapMaterial.dispose();if(this._equirectMaterial!==null)this._equirectMaterial.dispose();if(this._blurMaterial!==null)this._blurMaterial.dispose();if(this._ggxMaterial!==null)this._ggxMaterial.dispose();if(this._integrationMaterial!==null)this._integrationMaterial.dispose();this._boxMesh.geometry.dispose()}static lodToRoughness(J,Q){return Q>0?1-Math.sqrt(1-J/Q):0}_setSize(J){this._cubeSize=Math.max(IH,P$(J))}_fromTexture(J,Q){if(J.mapping===X7||J.mapping===b8)this._setSize(J.image.length===0?IH:J.image[0].width||J.image[0].image.width);else this._setSize(J.image.width/4);let $=Q||this._allocateTarget();return this._textureToCubemap(J),this._applyPMREM($),$}_allocateTarget(){let J=this._cubeSize,Q=AH(J,!1,!1),$=Math.log2(J)-sN;for(let W=0;W<=$;W++)Q.texture.mipmaps.push({width:J>>W,height:J>>W});return Q.texture.name="PMREM",Q.texture.isPMREMTexture=!0,Q}_getSourceTarget(J=!1){let Q=this._cubeSize,$=this._sourceTarget;if($===null||$.width!==Q||J&&$.depthBuffer===!1){if($!==null)$.dispose();this._sourceTarget=AH(Q,!0,J)}return this._sourceTarget}_compileMaterial(J){this._boxMesh.material=J,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}_renderCube(J,Q,$){let W=this._boxMesh,Z=this._cubeCamera;W.material=$,Z.renderTarget=J,Z.activeMipmapLevel=Q;let K=J.width>>Q;J.viewport.set(0,0,K,K),Z.update(this._renderer,W),J.viewport.set(0,0,J.width,J.height)}_textureToCubemap(J){let Q;if(J.mapping===X7||J.mapping===b8){if(this._cubemapMaterial===null)this._cubemapMaterial=PH();Q=this._cubemapMaterial,Q.uniforms.flipEnvMap.value=J.isRenderTargetTexture===!1?-1:1}else{if(this._equirectMaterial===null)this._equirectMaterial=_H();Q=this._equirectMaterial}Q.uniforms.envMap.value=J,this._renderCube(this._getSourceTarget(),0,Q)}_applyPMREM(J){if(this._ggxMaterial===null)this._ggxMaterial=tN(),this._integrationMaterial=eN();let Q=this._cubeSize,$=J.texture.mipmaps.length-1,W=this._ggxMaterial.uniforms;W.envMap.value=this._sourceTarget.texture;let Z=this._integrationMaterial.uniforms;Z.envMap.value=this._sourceTarget.texture,Z.sourceLod.value=Math.log2(Q/iH);for(let K=0;K<=$;K++){let H=h6.lodToRoughness(K,$);if(K>$-oN)Z.roughness.value=H,this._renderCube(J,K,this._integrationMaterial);else{let Y=H>0?Math.log2(Q)+0.5*Math.log2(6/(sH*Math.pow(H,4)))+0.5:0;W.roughness.value=H,W.lodBias.value=Y,this._renderCube(J,K,this._ggxMaterial)}}}_blur(J,Q){if(this._blurMaterial===null)this._blurMaterial=J5();let $=this._blurMaterial,W=$.uniforms,Z=this._sourceTarget;W.sigma.value=Math.min(Q,Math.PI)/Math.SQRT2,W.envMap.value=Z.texture,this._renderCube(J,0,$),W.envMap.value=J.texture,this._renderCube(Z,0,$)}}function AH(J,Q,$){return new b6(J,{minFilter:p9,generateMipmaps:Q,type:q9,colorSpace:k$,depthBuffer:$})}function I7(J,Q,$){return new w9({name:J,uniforms:Q,vertexShader:o0.cube_vert,fragmentShader:$,side:lJ,blending:K8,depthTest:!1,depthWrite:!1})}function tN(){return I7("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${sH}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function eN(){return I7("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:iH}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function J5(){return I7("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${iN}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function _H(){return I7("PMREMEquirectangularToCubemap",{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function PH(){return I7("PMREMCubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureCube( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) ).rgb, 1.0 );

		}
	`)}function Q5(J){let Q=new WeakMap,$=new WeakMap,W=null;function Z(N,q=!1){if(N===null||N===void 0)return null;if(q)return H(N);return K(N)}function K(N){if(N&&N.isTexture){let q=N.mapping;if(q===Y6||q===X6)if(Q.has(N)){let R=Q.get(N).texture;return Y(R,N.mapping)}else{let R=N.image;if(R&&R.height>0){let V=new b6(R.height);return V.fromEquirectangularTexture(J,N),Q.set(N,V),N.addEventListener("dispose",U),Y(V.texture,N.mapping)}else return null}}return N}function H(N){if(N&&N.isTexture&&N.isPMREMTexture!==!0){let q=N.mapping,R=q===Y6||q===X6,V=q===X7||q===b8;if(R||V){let F=$.get(N),D=F!==void 0?F.texture.pmremVersion:0;if(N.isRenderTargetTexture&&N.pmremVersion!==D){if(W===null)W=new h6(J);return F=R?W.fromEquirectangular(N,F):W.fromCubemap(N,F),F.texture.pmremVersion=N.pmremVersion,$.set(N,F),F.texture}else if(F!==void 0)return F.texture;else{let I=N.image;if(R&&I&&I.height>0||V&&I&&X(I)){if(W===null)W=new h6(J);return F=R?W.fromEquirectangular(N):W.fromCubemap(N),F.texture.pmremVersion=N.pmremVersion,$.set(N,F),N.addEventListener("dispose",G),F.texture}else return null}}}return N}function Y(N,q){if(q===Y6)N.mapping=X7;else if(q===X6)N.mapping=b8;return N}function X(N){let q=0,R=6;for(let V=0;V<R;V++)if(N[V]!==void 0)q++;return q===R}function U(N){let q=N.target;q.removeEventListener("dispose",U);let R=Q.get(q);if(R!==void 0)Q.delete(q),R.dispose()}function G(N){let q=N.target;q.removeEventListener("dispose",G);let R=$.get(q);if(R!==void 0)$.delete(q),R.dispose()}function E(){if(Q=new WeakMap,$=new WeakMap,W!==null)W.dispose(),W=null}return{get:Z,dispose:E}}function $5(J){let Q={};function $(W){if(Q[W]!==void 0)return Q[W];let Z=J.getExtension(W);return Q[W]=Z,Z}return{has:function(W){return $(W)!==null},init:function(){$("EXT_color_buffer_float"),$("WEBGL_clip_cull_distance"),$("OES_texture_float_linear"),$("EXT_color_buffer_half_float"),$("WEBGL_multisampled_render_to_texture"),$("WEBGL_render_shared_exponent")},get:function(W){let Z=$(W);if(Z===null)$8("WebGLRenderer: "+W+" extension not supported.");return Z}}}function W5(J,Q,$,W){let Z={},K=new WeakMap,H=new FinalizationRegistry((R)=>delete Z[R]);function Y(R){X(R.target)}function X(R){if(R.index!==null)Q.remove(R.index);for(let F in R.attributes)Q.remove(R.attributes[F]);R.removeEventListener("dispose",Y),delete Z[R.id],H.unregister(R);let V=K.get(R);if(V)Q.remove(V),K.delete(R);if(W.releaseStatesOfGeometry(R),R.isInstancedBufferGeometry===!0)delete R._maxInstanceCount;$.memory.geometries--}function U(R,V){if(Z[V.id]!==void 0)return V;return V.addEventListener("dispose",Y),Z[V.id]=new WeakRef(V),H.register(V,V.id,V),$.memory.geometries++,V}function G(R){let V=R.attributes;for(let F in V)Q.update(V[F],J.ARRAY_BUFFER)}function E(R){let V=R.index,F=R.attributes.position,D=0;if(F===void 0)return;let I=V!==null?V.array.length:F.array.length/3-1,L=new(F.count>=65535?L6:k6)(Math.ceil(I/3)*6,1),_=L.array;if(V!==null){let O=V.array;D=V.version;for(let B=0,w=0;B<I;B+=3){let f=O[B+0],S=O[B+1],p=O[B+2];_[w++]=f,_[w++]=S,_[w++]=S,_[w++]=p,_[w++]=p,_[w++]=f}}else{D=F.version;for(let O=0,B=0;O<I;O+=3){let w=O+0,f=O+1,S=O+2;_[B++]=w,_[B++]=f,_[B++]=f,_[B++]=S,_[B++]=S,_[B++]=w}}L.version=D;let P=K.get(R);if(P)Q.remove(P);K.set(R,L)}function N(R){let V=K.get(R);if(V){let F=R.index;if(F!==null){if(V.version<F.version)E(R)}}else E(R);return K.get(R)}function q(){for(let R in Z){let V=Z[R].deref();if(V!==void 0)X(V)}}return{get:U,update:G,getWireframeAttribute:N,dispose:q}}function Z5(J,Q,$){let W;function Z(E){W=E}let K,H;function Y(E){K=E.type,H=E.bytesPerElement}function X(E,N){J.drawElements(W,N,K,E*H),$.update(N,W,1)}function U(E,N,q){if(q===0)return;J.drawElementsInstanced(W,N,K,E*H,q),$.update(N,W,q)}function G(E,N,q){if(q===0)return;Q.get("WEBGL_multi_draw").multiDrawElementsWEBGL(W,N,0,K,E,0,q);let V=0;for(let F=0;F<q;F++)V+=N[F];$.update(V,W,1)}this.setMode=Z,this.setIndex=Y,this.render=X,this.renderInstances=U,this.renderMultiDraw=G}function K5(J){let Q={geometries:0,textures:0},$={frame:0,calls:0,triangles:0,points:0,lines:0};function W(K,H,Y){switch($.calls++,H){case J.TRIANGLES:$.triangles+=Y*(K/3);break;case J.LINES:$.lines+=Y*(K/2);break;case J.LINE_STRIP:$.lines+=Y*(K-1);break;case J.LINE_LOOP:$.lines+=Y*K;break;case J.POINTS:$.points+=Y*K;break;default:p0("WebGLInfo: Unknown draw mode:",H);break}}function Z(){$.calls=0,$.triangles=0,$.points=0,$.lines=0}return{memory:Q,render:$,programs:null,autoReset:!0,reset:Z,update:W}}function H5(J,Q,$){let W=new WeakMap,Z=new GJ;function K(H,Y,X){let U=H.morphTargetInfluences,G=Y.morphAttributes.position||Y.morphAttributes.normal||Y.morphAttributes.color,E=G!==void 0?G.length:0,N=W.get(Y);if(N===void 0||N.count!==E){let w=function(){O.dispose(),W.delete(Y),Y.removeEventListener("dispose",w)};if(N!==void 0)N.texture.dispose();let q=Y.morphAttributes.position!==void 0,R=Y.morphAttributes.normal!==void 0,V=Y.morphAttributes.color!==void 0,F=Y.morphAttributes.position||[],D=Y.morphAttributes.normal||[],I=Y.morphAttributes.color||[],z=0;if(q===!0)z=1;if(R===!0)z=2;if(V===!0)z=3;let L=Y.attributes.position.count*z,_=1;if(L>Q.maxTextureSize)_=Math.ceil(L/Q.maxTextureSize),L=Q.maxTextureSize;let P=new Float32Array(L*_*4*E),O=new M6(P,L,_,E);O.type=_9,O.needsUpdate=!0;let B=z*4;for(let f=0;f<E;f++){let S=F[f],p=D[f],r=I[f],C=L*_*4*f;for(let c=0;c<S.count;c++){let n=c*B;if(q===!0)Z.fromBufferAttribute(S,c),P[C+n+0]=Z.x,P[C+n+1]=Z.y,P[C+n+2]=Z.z,P[C+n+3]=0;if(R===!0)Z.fromBufferAttribute(p,c),P[C+n+4]=Z.x,P[C+n+5]=Z.y,P[C+n+6]=Z.z,P[C+n+7]=0;if(V===!0)Z.fromBufferAttribute(r,c),P[C+n+8]=Z.x,P[C+n+9]=Z.y,P[C+n+10]=Z.z,P[C+n+11]=r.itemSize===4?Z.w:1}}N={count:E,texture:O,size:new X0(L,_)},W.set(Y,N),Y.addEventListener("dispose",w)}if(H.isInstancedMesh===!0&&H.morphTexture!==null)X.getUniforms().setValue(J,"morphTexture",H.morphTexture,$);else{let q=0;for(let V=0;V<U.length;V++)q+=U[V];let R=Y.morphTargetsRelative?1:1-q;X.getUniforms().setValue(J,"morphTargetBaseInfluence",R),X.getUniforms().setValue(J,"morphTargetInfluences",U)}X.getUniforms().setValue(J,"morphTargetsTexture",N.texture,$),X.getUniforms().setValue(J,"morphTargetsTextureSize",N.size)}return{update:K}}function Y5(J,Q,$,W,Z){let K=new WeakMap;function H(U){let G=Z.render.frame,E=U.geometry,N=Q.get(U,E);if(K.get(N)!==G)Q.update(N),K.set(N,G);if(U.isInstancedMesh){if(U.hasEventListener("dispose",X)===!1)U.addEventListener("dispose",X);if(K.get(U)!==G){if($.update(U.instanceMatrix,J.ARRAY_BUFFER),U.instanceColor!==null)$.update(U.instanceColor,J.ARRAY_BUFFER);K.set(U,G)}}if(U.isSkinnedMesh){let q=U.skeleton;if(K.get(q)!==G)q.update(),K.set(q,G)}return N}function Y(){K=new WeakMap}function X(U){let G=U.target;if(G.removeEventListener("dispose",X),W.releaseStatesOfObject(G),$.remove(G.instanceMatrix),G.instanceColor!==null)$.remove(G.instanceColor)}return{update:H,dispose:Y}}var X5={[wQ]:"LINEAR_TONE_MAPPING",[TQ]:"REINHARD_TONE_MAPPING",[SQ]:"CINEON_TONE_MAPPING",[jQ]:"ACES_FILMIC_TONE_MAPPING",[vQ]:"AGX_TONE_MAPPING",[fQ]:"NEUTRAL_TONE_MAPPING",[yQ]:"CUSTOM_TONE_MAPPING"};function U5(J,Q,$,W,Z,K){let H=new tJ(Q,$,{type:J,depthBuffer:Z,stencilBuffer:K,samples:W?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),Y=null,X=null,U=null,G=new zJ;G.setAttribute("position",new UJ([-1,3,0,-1,-1,0,3,-1,0],3)),G.setAttribute("uv",new UJ([0,2,0,0,2,0],2));let E=new $W({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),N=new dJ(G,E),q=new y6(-1,1,1,-1,0,1),R=null,V=null,F=!1,D,I=null,z=[],L=!1;this.setSize=function(_,P){if(H.setSize(_,P),Y!==null)Y.setSize(_,P);if(X!==null)X.setSize(_,P);for(let O=0;O<z.length;O++){let B=z[O];if(B.setSize)B.setSize(_,P)}},this.setEffects=function(_){z=_,L=z.length>0&&z[0].isRenderPass===!0;let{width:P,height:O}=H;if(z.length>0&&Y===null)Y=new tJ(P,O,{type:q9,depthBuffer:!1,stencilBuffer:!1}),X=new tJ(P,O,{type:q9,depthBuffer:!1,stencilBuffer:!1});let B=Z===!0&&z.some((w)=>w.needsDepthTexture===!0);if(B!==(H.depthTexture!==null)){if(B===!0&&U===null){if(U=new d9(P,O),K===!0)U.format=l9,U.type=H8}H.dispose(),H.depthTexture=B?U:null,H.resolveDepthBuffer=B,H.storeMultisampledDepthBuffer=B}for(let w=0;w<z.length;w++){let f=z[w];if(f.setSize)f.setSize(P,O);if(B&&f.needsDepthTexture===!0&&f.setDepthTexture)f.setDepthTexture(U)}},this.begin=function(_,P){if(F)return!1;if(_.toneMapping===E9&&z.length===0)return!1;if(I=P,P!==null){let{width:O,height:B}=P;if(H.width!==O||H.height!==B)this.setSize(O,B)}if(L===!1)_.setRenderTarget(H);return D=_.toneMapping,_.toneMapping=E9,!0},this.hasRenderPass=function(){return L},this.end=function(_,P){_.toneMapping=D,F=!0;let O=H,B=Y;for(let w=0;w<z.length;w++){let f=z[w];if(f.enabled===!1)continue;if(f.render(_,B,O,P),f.needsSwap!==!1)O=B,B=B===Y?X:Y}if(R!==_.outputColorSpace||V!==_.toneMapping){if(R=_.outputColorSpace,V=_.toneMapping,E.defines={},t0.getTransfer(R)===EJ)E.defines.SRGB_TRANSFER="";let w=X5[V];if(w)E.defines[w]="";E.needsUpdate=!0}E.uniforms.tDiffuse.value=O.texture,_.setRenderTarget(I),_.render(N,q),I=null,F=!1},this.isCompositing=function(){return F},this.dispose=function(){if(H.dispose(),Y!==null)Y.dispose();if(X!==null)X.dispose();G.dispose(),E.dispose()}}var oH=new BJ,aH=new d9(1,1),rH=new z6(1),tH=new M6,eH=new j$,JY=new B6,CH=[],wH=[],TH=new Float32Array(16),SH=new Float32Array(9),jH=new Float32Array(4);function p8(J,Q,$){let W=J[0];if(W<=0||W>0)return J;let Z=Q*$,K=CH[Z];if(K===void 0)K=new Float32Array(Z),CH[Z]=K;if(Q!==0){W.toArray(K,0);for(let H=1,Y=0;H!==Q;++H)Y+=$,J[H].toArray(K,Y)}return K}function IJ(J,Q){if(J.length!==Q.length)return!1;for(let $=0,W=J.length;$<W;$++)if(J[$]!==Q[$])return!1;return!0}function AJ(J,Q){for(let $=0,W=Q.length;$<W;$++)J[$]=Q[$]}function x6(J,Q){let $=wH[Q];if($===void 0)$=new Int32Array(Q),wH[Q]=$;for(let W=0;W!==Q;++W)$[W]=J.allocateTextureUnit();return $}function G5(J,Q){let $=this.cache;if($[0]===Q)return;J.uniform1f(this.addr,Q),$[0]=Q}function N5(J,Q){let $=this.cache;if(Q.x!==void 0){if($[0]!==Q.x||$[1]!==Q.y)J.uniform2f(this.addr,Q.x,Q.y),$[0]=Q.x,$[1]=Q.y}else{if(IJ($,Q))return;J.uniform2fv(this.addr,Q),AJ($,Q)}}function E5(J,Q){let $=this.cache;if(Q.x!==void 0){if($[0]!==Q.x||$[1]!==Q.y||$[2]!==Q.z)J.uniform3f(this.addr,Q.x,Q.y,Q.z),$[0]=Q.x,$[1]=Q.y,$[2]=Q.z}else if(Q.r!==void 0){if($[0]!==Q.r||$[1]!==Q.g||$[2]!==Q.b)J.uniform3f(this.addr,Q.r,Q.g,Q.b),$[0]=Q.r,$[1]=Q.g,$[2]=Q.b}else{if(IJ($,Q))return;J.uniform3fv(this.addr,Q),AJ($,Q)}}function q5(J,Q){let $=this.cache;if(Q.x!==void 0){if($[0]!==Q.x||$[1]!==Q.y||$[2]!==Q.z||$[3]!==Q.w)J.uniform4f(this.addr,Q.x,Q.y,Q.z,Q.w),$[0]=Q.x,$[1]=Q.y,$[2]=Q.z,$[3]=Q.w}else{if(IJ($,Q))return;J.uniform4fv(this.addr,Q),AJ($,Q)}}function F5(J,Q){let $=this.cache,W=Q.elements;if(W===void 0){if(IJ($,Q))return;J.uniformMatrix2fv(this.addr,!1,Q),AJ($,Q)}else{if(IJ($,W))return;jH.set(W),J.uniformMatrix2fv(this.addr,!1,jH),AJ($,W)}}function D5(J,Q){let $=this.cache,W=Q.elements;if(W===void 0){if(IJ($,Q))return;J.uniformMatrix3fv(this.addr,!1,Q),AJ($,Q)}else{if(IJ($,W))return;SH.set(W),J.uniformMatrix3fv(this.addr,!1,SH),AJ($,W)}}function O5(J,Q){let $=this.cache,W=Q.elements;if(W===void 0){if(IJ($,Q))return;J.uniformMatrix4fv(this.addr,!1,Q),AJ($,Q)}else{if(IJ($,W))return;TH.set(W),J.uniformMatrix4fv(this.addr,!1,TH),AJ($,W)}}function R5(J,Q){let $=this.cache;if($[0]===Q)return;J.uniform1i(this.addr,Q),$[0]=Q}function M5(J,Q){let $=this.cache;if(Q.x!==void 0){if($[0]!==Q.x||$[1]!==Q.y)J.uniform2i(this.addr,Q.x,Q.y),$[0]=Q.x,$[1]=Q.y}else{if(IJ($,Q))return;J.uniform2iv(this.addr,Q),AJ($,Q)}}function k5(J,Q){let $=this.cache;if(Q.x!==void 0){if($[0]!==Q.x||$[1]!==Q.y||$[2]!==Q.z)J.uniform3i(this.addr,Q.x,Q.y,Q.z),$[0]=Q.x,$[1]=Q.y,$[2]=Q.z}else{if(IJ($,Q))return;J.uniform3iv(this.addr,Q),AJ($,Q)}}function L5(J,Q){let $=this.cache;if(Q.x!==void 0){if($[0]!==Q.x||$[1]!==Q.y||$[2]!==Q.z||$[3]!==Q.w)J.uniform4i(this.addr,Q.x,Q.y,Q.z,Q.w),$[0]=Q.x,$[1]=Q.y,$[2]=Q.z,$[3]=Q.w}else{if(IJ($,Q))return;J.uniform4iv(this.addr,Q),AJ($,Q)}}function V5(J,Q){let $=this.cache;if($[0]===Q)return;J.uniform1ui(this.addr,Q),$[0]=Q}function B5(J,Q){let $=this.cache;if(Q.x!==void 0){if($[0]!==Q.x||$[1]!==Q.y)J.uniform2ui(this.addr,Q.x,Q.y),$[0]=Q.x,$[1]=Q.y}else{if(IJ($,Q))return;J.uniform2uiv(this.addr,Q),AJ($,Q)}}function z5(J,Q){let $=this.cache;if(Q.x!==void 0){if($[0]!==Q.x||$[1]!==Q.y||$[2]!==Q.z)J.uniform3ui(this.addr,Q.x,Q.y,Q.z),$[0]=Q.x,$[1]=Q.y,$[2]=Q.z}else{if(IJ($,Q))return;J.uniform3uiv(this.addr,Q),AJ($,Q)}}function I5(J,Q){let $=this.cache;if(Q.x!==void 0){if($[0]!==Q.x||$[1]!==Q.y||$[2]!==Q.z||$[3]!==Q.w)J.uniform4ui(this.addr,Q.x,Q.y,Q.z,Q.w),$[0]=Q.x,$[1]=Q.y,$[2]=Q.z,$[3]=Q.w}else{if(IJ($,Q))return;J.uniform4uiv(this.addr,Q),AJ($,Q)}}function g6(J){if(J.version===0)J.compareFunction=z$,J.needsUpdate=!0;return J}function A5(J,Q,$){let W=this.cache,Z=$.allocateTextureUnit();if(W[0]!==Z)J.uniform1i(this.addr,Z),W[0]=Z;let K;if(this.type===J.SAMPLER_2D_SHADOW)K=g6(aH);else K=oH;$.setTexture2D(Q||K,Z)}function _5(J,Q,$){let W=this.cache,Z=$.allocateTextureUnit();if(W[0]!==Z)J.uniform1i(this.addr,Z),W[0]=Z;$.setTexture3D(Q||eH,Z)}function P5(J,Q,$){let W=this.cache,Z=$.allocateTextureUnit();if(W[0]!==Z)J.uniform1i(this.addr,Z),W[0]=Z;let K;if(this.type===J.SAMPLER_CUBE_SHADOW)K=g6(rH);else K=JY;$.setTextureCube(Q||K,Z)}function C5(J,Q,$){let W=this.cache,Z=$.allocateTextureUnit();if(W[0]!==Z)J.uniform1i(this.addr,Z),W[0]=Z;$.setTexture2DArray(Q||tH,Z)}function w5(J){switch(J){case 5126:return G5;case 35664:return N5;case 35665:return E5;case 35666:return q5;case 35674:return F5;case 35675:return D5;case 35676:return O5;case 5124:case 35670:return R5;case 35667:case 35671:return M5;case 35668:case 35672:return k5;case 35669:case 35673:return L5;case 5125:return V5;case 36294:return B5;case 36295:return z5;case 36296:return I5;case 35678:case 36198:case 36298:case 36306:case 35682:return A5;case 35679:case 36299:case 36307:return _5;case 35680:case 36300:case 36308:case 36293:return P5;case 36289:case 36303:case 36311:case 36292:return C5}}function T5(J,Q){J.uniform1fv(this.addr,Q)}function S5(J,Q){let $=p8(Q,this.size,2);J.uniform2fv(this.addr,$)}function j5(J,Q){let $=p8(Q,this.size,3);J.uniform3fv(this.addr,$)}function y5(J,Q){let $=p8(Q,this.size,4);J.uniform4fv(this.addr,$)}function v5(J,Q){let $=p8(Q,this.size,4);J.uniformMatrix2fv(this.addr,!1,$)}function f5(J,Q){let $=p8(Q,this.size,9);J.uniformMatrix3fv(this.addr,!1,$)}function h5(J,Q){let $=p8(Q,this.size,16);J.uniformMatrix4fv(this.addr,!1,$)}function b5(J,Q){J.uniform1iv(this.addr,Q)}function x5(J,Q){J.uniform2iv(this.addr,Q)}function g5(J,Q){J.uniform3iv(this.addr,Q)}function p5(J,Q){J.uniform4iv(this.addr,Q)}function m5(J,Q){J.uniform1uiv(this.addr,Q)}function l5(J,Q){J.uniform2uiv(this.addr,Q)}function d5(J,Q){J.uniform3uiv(this.addr,Q)}function u5(J,Q){J.uniform4uiv(this.addr,Q)}function c5(J,Q,$){let W=this.cache,Z=Q.length,K=x6($,Z);if(!IJ(W,K))J.uniform1iv(this.addr,K),AJ(W,K);let H;if(this.type===J.SAMPLER_2D_SHADOW)H=g6(aH);else H=oH;for(let Y=0;Y!==Z;++Y)$.setTexture2D(Q[Y]||H,K[Y])}function n5(J,Q,$){let W=this.cache,Z=Q.length,K=x6($,Z);if(!IJ(W,K))J.uniform1iv(this.addr,K),AJ(W,K);for(let H=0;H!==Z;++H)$.setTexture3D(Q[H]||eH,K[H])}function s5(J,Q,$){let W=this.cache,Z=Q.length,K=x6($,Z);if(!IJ(W,K))J.uniform1iv(this.addr,K),AJ(W,K);let H;if(this.type===J.SAMPLER_CUBE_SHADOW)H=g6(rH);else H=JY;for(let Y=0;Y!==Z;++Y)$.setTextureCube(Q[Y]||H,K[Y])}function i5(J,Q,$){let W=this.cache,Z=Q.length,K=x6($,Z);if(!IJ(W,K))J.uniform1iv(this.addr,K),AJ(W,K);for(let H=0;H!==Z;++H)$.setTexture2DArray(Q[H]||tH,K[H])}function o5(J){switch(J){case 5126:return T5;case 35664:return S5;case 35665:return j5;case 35666:return y5;case 35674:return v5;case 35675:return f5;case 35676:return h5;case 5124:case 35670:return b5;case 35667:case 35671:return x5;case 35668:case 35672:return g5;case 35669:case 35673:return p5;case 5125:return m5;case 36294:return l5;case 36295:return d5;case 36296:return u5;case 35678:case 36198:case 36298:case 36306:case 35682:return c5;case 35679:case 36299:case 36307:return n5;case 35680:case 36300:case 36308:case 36293:return s5;case 36289:case 36303:case 36311:case 36292:return i5}}class QY{constructor(J,Q,$){this.id=J,this.addr=$,this.cache=[],this.type=Q.type,this.setValue=w5(Q.type)}}class $Y{constructor(J,Q,$){this.id=J,this.addr=$,this.cache=[],this.type=Q.type,this.size=Q.size,this.setValue=o5(Q.type)}}class WY{constructor(J){this.id=J,this.seq=[],this.map={}}setValue(J,Q,$){let W=this.seq;for(let Z=0,K=W.length;Z!==K;++Z){let H=W[Z];H.setValue(J,Q[H.id],$)}}}var MW=/(\w+)(\])?(\[|\.)?/g;function yH(J,Q){J.seq.push(Q),J.map[Q.id]=Q}function a5(J,Q,$){let W=J.name,Z=W.length;MW.lastIndex=0;while(!0){let K=MW.exec(W),H=MW.lastIndex,Y=K[1],X=K[2]==="]",U=K[3];if(X)Y=Y|0;if(U===void 0||U==="["&&H+2===Z){yH($,U===void 0?new QY(Y,J,Q):new $Y(Y,J,Q));break}else{let E=$.map[Y];if(E===void 0)E=new WY(Y),yH($,E);$=E}}}class z7{constructor(J,Q){this.seq=[],this.map={};let $=J.getProgramParameter(Q,J.ACTIVE_UNIFORMS);for(let K=0;K<$;++K){let H=J.getActiveUniform(Q,K),Y=J.getUniformLocation(Q,H.name);a5(H,Y,this)}let W=[],Z=[];for(let K of this.seq)if(K.type===J.SAMPLER_2D_SHADOW||K.type===J.SAMPLER_CUBE_SHADOW||K.type===J.SAMPLER_2D_ARRAY_SHADOW)W.push(K);else Z.push(K);if(W.length>0)this.seq=W.concat(Z)}setValue(J,Q,$,W){let Z=this.map[Q];if(Z!==void 0)Z.setValue(J,$,W)}setOptional(J,Q,$){let W=Q[$];if(W!==void 0)this.setValue(J,$,W)}static upload(J,Q,$,W){for(let Z=0,K=Q.length;Z!==K;++Z){let H=Q[Z],Y=$[H.id];if(Y.needsUpdate!==!1)H.setValue(J,Y.value,W)}}static seqWithValue(J,Q){let $=[];for(let W=0,Z=J.length;W!==Z;++W){let K=J[W];if(K.id in Q)$.push(K)}return $}}function vH(J,Q,$){let W=J.createShader(Q);return J.shaderSource(W,$),J.compileShader(W),W}var r5=37297,t5=0;function e5(J,Q){let $=J.split(`
`),W=[],Z=Math.max(Q-6,0),K=Math.min(Q+6,$.length);for(let H=Z;H<K;H++){let Y=H+1;W.push(`${Y===Q?">":" "} ${Y}: ${$[H]}`)}return W.join(`
`)}var fH=new d0;function JE(J){t0._getMatrix(fH,t0.workingColorSpace,J);let Q=`mat3( ${fH.elements.map(($)=>$.toFixed(4))} )`;switch(t0.getTransfer(J)){case L$:return[Q,"LinearTransferOETF"];case EJ:return[Q,"sRGBTransferOETF"];default:return w0("WebGLProgram: Unsupported color space: ",J),[Q,"LinearTransferOETF"]}}function hH(J,Q,$){let W=J.getShaderParameter(Q,J.COMPILE_STATUS),K=(J.getShaderInfoLog(Q)||"").trim();if(W&&K==="")return"";let H=/ERROR: 0:(\d+)/.exec(K);if(H){let Y=parseInt(H[1]);return $.toUpperCase()+`

`+K+`

`+e5(J.getShaderSource(Q),Y)}else return K}function QE(J,Q){let $=JE(Q);return[`vec4 ${J}( vec4 value ) {`,`	return ${$[1]}( vec4( ${$[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}var $E={[wQ]:"Linear",[TQ]:"Reinhard",[SQ]:"Cineon",[jQ]:"ACESFilmic",[vQ]:"AgX",[fQ]:"Neutral",[yQ]:"Custom"};function WE(J,Q){let $=$E[Q];if($===void 0)return w0("WebGLProgram: Unsupported toneMapping:",Q),"vec3 "+J+"( vec3 color ) { return LinearToneMapping( color ); }";return"vec3 "+J+"( vec3 color ) { return "+$+"ToneMapping( color ); }"}var f6=new v;function ZE(){t0.getLuminanceCoefficients(f6);let J=f6.x.toFixed(4),Q=f6.y.toFixed(4),$=f6.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${J}, ${Q}, ${$} );`,"\treturn dot( weights, rgb );","}"].join(`
`)}function KE(J){return[J.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",J.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(B7).join(`
`)}function HE(J){let Q=[];for(let $ in J){let W=J[$];if(W===!1)continue;Q.push("#define "+$+" "+W)}return Q.join(`
`)}function YE(J,Q){let $={},W=J.getProgramParameter(Q,J.ACTIVE_ATTRIBUTES);for(let Z=0;Z<W;Z++){let K=J.getActiveAttrib(Q,Z),H=K.name,Y=1;if(K.type===J.FLOAT_MAT2)Y=2;if(K.type===J.FLOAT_MAT3)Y=3;if(K.type===J.FLOAT_MAT4)Y=4;$[H]={type:K.type,location:J.getAttribLocation(Q,H),locationSize:Y}}return $}function B7(J){return J!==""}function bH(J,Q){let $=Q.numSpotLightShadows+Q.numSpotLightMaps-Q.numSpotLightShadowsWithMaps;return J.replace(/NUM_SUN_LIGHTS/g,Q.numSunLights).replace(/NUM_DIR_LIGHTS/g,Q.numDirLights).replace(/NUM_SPOT_LIGHTS/g,Q.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,Q.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,$).replace(/NUM_RECT_AREA_LIGHTS/g,Q.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,Q.numPointLights).replace(/NUM_HEMI_LIGHTS/g,Q.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,Q.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,Q.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,Q.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,Q.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,Q.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,Q.numLightProbeGrids)}function xH(J,Q){return J.replace(/NUM_CLIPPING_PLANES/g,Q.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,Q.numClippingPlanes-Q.numClipIntersection)}var XE=/^[ \t]*#include +<([\w\d./]+)>/gm;function LW(J){return J.replace(XE,UE)}function UE(J,Q){let $=o0[Q];if($===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+Q+">");return LW($)}var GE=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function gH(J){return J.replace(GE,NE)}function NE(J,Q,$,W){let Z="";for(let K=parseInt(Q);K<parseInt($);K++)Z+=W.replace(/\[\s*i\s*\]/g,"[ "+K+" ]").replace(/UNROLLED_LOOP_INDEX/g,K);return Z}function pH(J){let Q=`precision ${J.precision} float;
	precision ${J.precision} int;
	precision ${J.precision} sampler2D;
	precision ${J.precision} samplerCube;
	precision ${J.precision} sampler3D;
	precision ${J.precision} sampler2DArray;
	precision ${J.precision} sampler2DShadow;
	precision ${J.precision} samplerCubeShadow;
	precision ${J.precision} sampler2DArrayShadow;
	precision ${J.precision} isampler2D;
	precision ${J.precision} isampler3D;
	precision ${J.precision} isamplerCube;
	precision ${J.precision} isampler2DArray;
	precision ${J.precision} usampler2D;
	precision ${J.precision} usampler3D;
	precision ${J.precision} usamplerCube;
	precision ${J.precision} usampler2DArray;
	`;if(J.precision==="highp")Q+=`
#define HIGH_PRECISION`;else if(J.precision==="mediump")Q+=`
#define MEDIUM_PRECISION`;else if(J.precision==="lowp")Q+=`
#define LOW_PRECISION`;return Q}var EE={[H7]:"SHADOWMAP_TYPE_PCF",[v8]:"SHADOWMAP_TYPE_VSM"};function qE(J){return EE[J.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var FE={[b8]:"ENVMAP_MODE_REFRACTION"};function DE(J){if(J.envMap===!1)return"ENVMAP_MODE_REFLECTION";return FE[J.envMapMode]||"ENVMAP_MODE_REFLECTION"}var OE={[YK]:"ENVMAP_BLENDING_MULTIPLY",[XK]:"ENVMAP_BLENDING_MIX",[UK]:"ENVMAP_BLENDING_ADD"};function RE(J){if(J.envMap===!1)return"ENVMAP_BLENDING_NONE";return OE[J.combine]||"ENVMAP_BLENDING_NONE"}function ME(J,Q,$,W){let Z=J.getContext(),K=$.defines,H=$.vertexShader,Y=$.fragmentShader,X=qE($),U=$.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",G=DE($),E=RE($),N=KE($),q=HE(K),R=Z.createProgram(),V,F,D=$.glslVersion?"#version "+$.glslVersion+`
`:"";if($.isRawShaderMaterial){if(V=["#define SHADER_TYPE "+$.shaderType,"#define SHADER_NAME "+$.shaderName,q].filter(B7).join(`
`),V.length>0)V+=`
`;if(F=["#define SHADER_TYPE "+$.shaderType,"#define SHADER_NAME "+$.shaderName,q].filter(B7).join(`
`),F.length>0)F+=`
`}else V=[pH($),"#define SHADER_TYPE "+$.shaderType,"#define SHADER_NAME "+$.shaderName,q,$.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",$.batching?"#define USE_BATCHING":"",$.batchingColor?"#define USE_BATCHING_COLOR":"",$.instancing?"#define USE_INSTANCING":"",$.instancingColor?"#define USE_INSTANCING_COLOR":"",$.instancingMorph?"#define USE_INSTANCING_MORPH":"",$.useFog&&$.fog?"#define USE_FOG":"",$.useFog&&$.fogExp2?"#define FOG_EXP2":"",$.map?"#define USE_MAP":"",$.envMap?"#define USE_ENVMAP":"",$.envMap?"#define "+G:"",$.lightMap?"#define USE_LIGHTMAP":"",$.aoMap?"#define USE_AOMAP":"",$.bumpMap?"#define USE_BUMPMAP":"",$.normalMap?"#define USE_NORMALMAP":"",$.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",$.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",$.displacementMap?"#define USE_DISPLACEMENTMAP":"",$.emissiveMap?"#define USE_EMISSIVEMAP":"",$.anisotropy?"#define USE_ANISOTROPY":"",$.anisotropyMap?"#define USE_ANISOTROPYMAP":"",$.clearcoatMap?"#define USE_CLEARCOATMAP":"",$.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",$.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",$.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",$.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",$.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",$.specularMap?"#define USE_SPECULARMAP":"",$.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",$.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",$.roughnessMap?"#define USE_ROUGHNESSMAP":"",$.metalnessMap?"#define USE_METALNESSMAP":"",$.alphaMap?"#define USE_ALPHAMAP":"",$.alphaHash?"#define USE_ALPHAHASH":"",$.transmission?"#define USE_TRANSMISSION":"",$.transmissionMap?"#define USE_TRANSMISSIONMAP":"",$.thicknessMap?"#define USE_THICKNESSMAP":"",$.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",$.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",$.mapUv?"#define MAP_UV "+$.mapUv:"",$.alphaMapUv?"#define ALPHAMAP_UV "+$.alphaMapUv:"",$.lightMapUv?"#define LIGHTMAP_UV "+$.lightMapUv:"",$.aoMapUv?"#define AOMAP_UV "+$.aoMapUv:"",$.emissiveMapUv?"#define EMISSIVEMAP_UV "+$.emissiveMapUv:"",$.bumpMapUv?"#define BUMPMAP_UV "+$.bumpMapUv:"",$.normalMapUv?"#define NORMALMAP_UV "+$.normalMapUv:"",$.displacementMapUv?"#define DISPLACEMENTMAP_UV "+$.displacementMapUv:"",$.metalnessMapUv?"#define METALNESSMAP_UV "+$.metalnessMapUv:"",$.roughnessMapUv?"#define ROUGHNESSMAP_UV "+$.roughnessMapUv:"",$.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+$.anisotropyMapUv:"",$.clearcoatMapUv?"#define CLEARCOATMAP_UV "+$.clearcoatMapUv:"",$.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+$.clearcoatNormalMapUv:"",$.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+$.clearcoatRoughnessMapUv:"",$.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+$.diffuseRoughnessMapUv:"",$.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+$.iridescenceMapUv:"",$.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+$.iridescenceThicknessMapUv:"",$.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+$.sheenColorMapUv:"",$.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+$.sheenRoughnessMapUv:"",$.specularMapUv?"#define SPECULARMAP_UV "+$.specularMapUv:"",$.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+$.specularColorMapUv:"",$.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+$.specularIntensityMapUv:"",$.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+$.transmissionMapUv:"",$.thicknessMapUv?"#define THICKNESSMAP_UV "+$.thicknessMapUv:"",$.vertexTangents&&$.flatShading===!1?"#define USE_TANGENT":"",$.vertexNormals?"#define HAS_NORMAL":"",$.vertexColors?"#define USE_COLOR":"",$.vertexAlphas?"#define USE_COLOR_ALPHA":"",$.vertexUv1s?"#define USE_UV1":"",$.vertexUv2s?"#define USE_UV2":"",$.vertexUv3s?"#define USE_UV3":"",$.pointsUvs?"#define USE_POINTS_UV":"",$.flatShading?"#define FLAT_SHADED":"",$.skinning?"#define USE_SKINNING":"",$.morphTargets?"#define USE_MORPHTARGETS":"",$.morphNormals&&$.flatShading===!1?"#define USE_MORPHNORMALS":"",$.morphColors?"#define USE_MORPHCOLORS":"",$.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+$.morphTextureStride:"",$.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+$.morphTargetsCount:"",$.doubleSided?"#define DOUBLE_SIDED":"",$.flipSided?"#define FLIP_SIDED":"",$.shadowMapEnabled?"#define USE_SHADOWMAP":"",$.shadowMapEnabled?"#define "+X:"",$.sizeAttenuation?"#define USE_SIZEATTENUATION":"",$.numLightProbes>0?"#define USE_LIGHT_PROBES":"",$.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",$.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","\tattribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","\tattribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","\tuniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","\tattribute vec2 uv1;","#endif","#ifdef USE_UV2","\tattribute vec2 uv2;","#endif","#ifdef USE_UV3","\tattribute vec2 uv3;","#endif","#ifdef USE_TANGENT","\tattribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","\tattribute vec4 color;","#elif defined( USE_COLOR )","\tattribute vec3 color;","#endif","#ifdef USE_SKINNING","\tattribute vec4 skinIndex;","\tattribute vec4 skinWeight;","#endif",`
`].filter(B7).join(`
`),F=[pH($),"#define SHADER_TYPE "+$.shaderType,"#define SHADER_NAME "+$.shaderName,q,$.useFog&&$.fog?"#define USE_FOG":"",$.useFog&&$.fogExp2?"#define FOG_EXP2":"",$.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",$.map?"#define USE_MAP":"",$.matcap?"#define USE_MATCAP":"",$.envMap?"#define USE_ENVMAP":"",$.envMap?"#define "+U:"",$.envMap?"#define "+G:"",$.envMap?"#define "+E:"",$.envMapPMREM?"#define ENVMAP_MAX_LOD "+$.envMapMaxLod+".0":"",$.envMapPMREM?"#define ENVMAP_SIZE "+$.envMapSize+".0":"",$.lightMap?"#define USE_LIGHTMAP":"",$.aoMap?"#define USE_AOMAP":"",$.bumpMap?"#define USE_BUMPMAP":"",$.normalMap?"#define USE_NORMALMAP":"",$.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",$.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",$.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",$.emissiveMap?"#define USE_EMISSIVEMAP":"",$.anisotropy?"#define USE_ANISOTROPY":"",$.anisotropyMap?"#define USE_ANISOTROPYMAP":"",$.clearcoat?"#define USE_CLEARCOAT":"",$.clearcoatMap?"#define USE_CLEARCOATMAP":"",$.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",$.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",$.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",$.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",$.dispersion?"#define USE_DISPERSION":"",$.retroreflection?"#define USE_RETROREFLECTION":"",$.iridescence?"#define USE_IRIDESCENCE":"",$.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",$.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",$.specularMap?"#define USE_SPECULARMAP":"",$.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",$.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",$.roughnessMap?"#define USE_ROUGHNESSMAP":"",$.metalnessMap?"#define USE_METALNESSMAP":"",$.alphaMap?"#define USE_ALPHAMAP":"",$.alphaTest?"#define USE_ALPHATEST":"",$.alphaHash?"#define USE_ALPHAHASH":"",$.sheen?"#define USE_SHEEN":"",$.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",$.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",$.transmission?"#define USE_TRANSMISSION":"",$.transmissionMap?"#define USE_TRANSMISSIONMAP":"",$.thicknessMap?"#define USE_THICKNESSMAP":"",$.vertexTangents&&$.flatShading===!1?"#define USE_TANGENT":"",$.vertexColors||$.instancingColor?"#define USE_COLOR":"",$.vertexAlphas||$.batchingColor?"#define USE_COLOR_ALPHA":"",$.vertexUv1s?"#define USE_UV1":"",$.vertexUv2s?"#define USE_UV2":"",$.vertexUv3s?"#define USE_UV3":"",$.pointsUvs?"#define USE_POINTS_UV":"",$.gradientMap?"#define USE_GRADIENTMAP":"",$.flatShading?"#define FLAT_SHADED":"",$.doubleSided?"#define DOUBLE_SIDED":"",$.flipSided?"#define FLIP_SIDED":"",$.shadowMapEnabled?"#define USE_SHADOWMAP":"",$.shadowMapEnabled?"#define "+X:"",$.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",$.numLightProbes>0?"#define USE_LIGHT_PROBES":"",$.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",$.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",$.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",$.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",$.toneMapping!==E9?"#define TONE_MAPPING":"",$.toneMapping!==E9?o0.tonemapping_pars_fragment:"",$.toneMapping!==E9?WE("toneMapping",$.toneMapping):"",$.dithering?"#define DITHERING":"",$.opaque?"#define OPAQUE":"",o0.colorspace_pars_fragment,QE("linearToOutputTexel",$.outputColorSpace),ZE(),$.useDepthPacking?"#define DEPTH_PACKING "+$.depthPacking:"",`
`].filter(B7).join(`
`);if(H=LW(H),H=bH(H,$),H=xH(H,$),Y=LW(Y),Y=bH(Y,$),Y=xH(Y,$),H=gH(H),Y=gH(Y),$.isRawShaderMaterial!==!0)D=`#version 300 es
`,V=[N,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+V,F=["#define varying in",$.glslVersion===I$?"":"layout(location = 0) out highp vec4 pc_fragColor;",$.glslVersion===I$?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+F;let I=D+V+H,z=D+F+Y,L=vH(Z,Z.VERTEX_SHADER,I),_=vH(Z,Z.FRAGMENT_SHADER,z);if(Z.attachShader(R,L),Z.attachShader(R,_),$.index0AttributeName!==void 0)Z.bindAttribLocation(R,0,$.index0AttributeName);else if($.hasPositionAttribute===!0)Z.bindAttribLocation(R,0,"position");Z.linkProgram(R);function P(f){if(J.debug.checkShaderErrors){let S=Z.getProgramInfoLog(R)||"",p=Z.getShaderInfoLog(L)||"",r=Z.getShaderInfoLog(_)||"",C=S.trim(),c=p.trim(),n=r.trim(),x=!0,Z0=!0;if(Z.getProgramParameter(R,Z.LINK_STATUS)===!1)if(x=!1,typeof J.debug.onShaderError==="function")J.debug.onShaderError(Z,R,L,_);else{let d=hH(Z,L,"vertex"),a=hH(Z,_,"fragment");p0("WebGLProgram: Shader Error "+Z.getError()+" - VALIDATE_STATUS "+Z.getProgramParameter(R,Z.VALIDATE_STATUS)+`

Material Name: `+f.name+`
Material Type: `+f.type+`

Program Info Log: `+C+`
`+d+`
`+a)}else if(C!=="")w0("WebGLProgram: Program Info Log:",C);else if(c===""||n==="")Z0=!1;if(Z0)f.diagnostics={runnable:x,programLog:C,vertexShader:{log:c,prefix:V},fragmentShader:{log:n,prefix:F}}}Z.deleteShader(L),Z.deleteShader(_),O=new z7(Z,R),B=YE(Z,R)}let O;this.getUniforms=function(){if(O===void 0)P(this);return O};let B;this.getAttributes=function(){if(B===void 0)P(this);return B};let w=$.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){if(w===!1)w=Z.getProgramParameter(R,r5);return w},this.destroy=function(){W.releaseStatesOfProgram(this),Z.deleteProgram(R),this.program=void 0},this.type=$.shaderType,this.name=$.shaderName,this.id=t5++,this.cacheKey=Q,this.usedTimes=1,this.program=R,this.vertexShader=L,this.fragmentShader=_,this}var kE=0;class ZY{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(J,Q,$){let W=this._getShaderCacheForMaterial(J);if(W.has(Q)===!1)W.add(Q),Q.usedTimes++;if(W.has($)===!1)W.add($),$.usedTimes++;return this}remove(J){let Q=this.materialCache.get(J);for(let $ of Q)if($.usedTimes--,$.usedTimes===0)this.shaderCache.delete($.code);return this.materialCache.delete(J),this}getVertexShaderStage(J){return this._getShaderStage(J.vertexShader)}getFragmentShaderStage(J){return this._getShaderStage(J.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(J){let Q=this.materialCache,$=Q.get(J);if($===void 0)$=new Set,Q.set(J,$);return $}_getShaderStage(J){let Q=this.shaderCache,$=Q.get(J);if($===void 0)$=new KY(J),Q.set(J,$);return $}}class KY{constructor(J){this.id=kE++,this.code=J,this.usedTimes=0}}function LE(J){return J===Y8||J===D6||J===O6}function VE(J,Q,$,W,Z,K){let H=new E7,Y=new ZY,X=new Set,U=[],G=new Map,E=W.logarithmicDepthBuffer,N={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function q(O){if(X.add(O),O===0)return"uv";return`uv${O}`}function R(O,B,w,f,S,p){let r=f.fog,C=S.geometry,c=O.isMeshStandardMaterial||O.isMeshLambertMaterial||O.isMeshPhongMaterial?f.environment:null,n=O.isMeshStandardMaterial||O.isMeshLambertMaterial&&!O.envMap||O.isMeshPhongMaterial&&!O.envMap,x=Q.get(O.envMap||c,n),Z0=N[O.type],d=W.precision;if(O.precision!==null){if(d=W.getMaxPrecision(O.precision),d!==O.precision)w0("WebGLProgram.getParameters:",O.precision,"not supported, using",d,"instead.")}let a=C.morphAttributes.position||C.morphAttributes.normal||C.morphAttributes.color,Q0=a!==void 0?a.length:0,B0=0;if(C.morphAttributes.position!==void 0)B0=1;if(C.morphAttributes.normal!==void 0)B0=2;if(C.morphAttributes.color!==void 0)B0=3;let i,$0,I0,y0;if(Z0){let M0=O9[Z0];i=M0.vertexShader,$0=M0.fragmentShader}else{i=O.vertexShader,$0=O.fragmentShader;let M0=Y.getVertexShaderStage(O),XJ=Y.getFragmentShaderStage(O);Y.update(O,M0,XJ),I0=M0.id,y0=XJ.id}let v0=J.getRenderTarget(),L0=J.state.buffers.depth.getReversed(),$J=S.isInstancedMesh===!0,i0=S.isBatchedMesh===!0,x0=!!O.map,QJ=!!O.matcap,t=!!x,K0=t&&x.isPMREMTexture===!0,U0=!!O.aoMap,z0=!!O.lightMap,V0=!!O.bumpMap&&O.wireframe===!1,h0=!!O.normalMap,S0=!!O.displacementMap,a0=!!O.emissiveMap,r0=!!O.metalnessMap,ZJ=!!O.roughnessMap,y=O.anisotropy>0,LJ=O.clearcoat>0,c0=O.diffuseRoughness>0,RJ=O.dispersion>0,D0=O.retroreflectivity>0,HJ=O.iridescence>0,b0=O.sheen>0,l0=O.transmission>0,VJ=y&&!!O.anisotropyMap,A=LJ&&!!O.clearcoatMap,M=LJ&&!!O.clearcoatNormalMap,h=LJ&&!!O.clearcoatRoughnessMap,J0=c0&&!!O.diffuseRoughnessMap,e=HJ&&!!O.iridescenceMap,Y0=HJ&&!!O.iridescenceThicknessMap,E0=b0&&!!O.sheenColorMap,l=b0&&!!O.sheenRoughnessMap,o=!!O.specularMap,G0=!!O.specularColorMap,T=!!O.specularIntensityMap,s=l0&&!!O.transmissionMap,u=l0&&!!O.thicknessMap,W0=!!O.gradientMap,H0=!!O.alphaMap,F0=O.alphaTest>0,j0=!!O.alphaHash,T0=!!O.extensions,R0=E9;if(O.toneMapped){if(v0===null||v0.isXRRenderTarget===!0)R0=J.toneMapping}let f0=K0?x.isCompressedCubeTexture?x.image[0].mipmaps:x.mipmaps:null,n0={shaderID:Z0,shaderType:O.type,shaderName:O.name,vertexShader:i,fragmentShader:$0,defines:O.defines,customVertexShaderID:I0,customFragmentShaderID:y0,isRawShaderMaterial:O.isRawShaderMaterial===!0,glslVersion:O.glslVersion,precision:d,batching:i0,batchingColor:i0&&S._colorsTexture!==null,instancing:$J,instancingColor:$J&&S.instanceColor!==null,instancingMorph:$J&&S.morphTexture!==null,outputColorSpace:v0===null?J.outputColorSpace:v0.isXRRenderTarget===!0?v0.texture.colorSpace:t0.workingColorSpace,alphaToCoverage:!!O.alphaToCoverage,map:x0,matcap:QJ,envMap:t,envMapMode:t&&x.mapping,envMapPMREM:K0,envMapMaxLod:K0?f0.length-1:null,envMapSize:K0?f0[0].width:null,aoMap:U0,lightMap:z0,bumpMap:V0,normalMap:h0,displacementMap:S0,emissiveMap:a0,normalMapObjectSpace:h0&&O.normalMapType===LK,normalMapTangentSpace:h0&&O.normalMapType===M$,packedNormalMap:h0&&O.normalMapType===M$&&LE(O.normalMap.format),metalnessMap:r0,roughnessMap:ZJ,anisotropy:y,anisotropyMap:VJ,clearcoat:LJ,clearcoatMap:A,clearcoatNormalMap:M,clearcoatRoughnessMap:h,diffuseRoughness:c0,diffuseRoughnessMap:J0,dispersion:RJ,retroreflection:D0,iridescence:HJ,iridescenceMap:e,iridescenceThicknessMap:Y0,sheen:b0,sheenColorMap:E0,sheenRoughnessMap:l,specularMap:o,specularColorMap:G0,specularIntensityMap:T,transmission:l0,transmissionMap:s,thicknessMap:u,gradientMap:W0,opaque:O.transparent===!1&&O.blending===Y7&&O.alphaToCoverage===!1,alphaMap:H0,alphaTest:F0,alphaHash:j0,combine:O.combine,mapUv:x0&&q(O.map.channel),aoMapUv:U0&&q(O.aoMap.channel),lightMapUv:z0&&q(O.lightMap.channel),bumpMapUv:V0&&q(O.bumpMap.channel),normalMapUv:h0&&q(O.normalMap.channel),displacementMapUv:S0&&q(O.displacementMap.channel),emissiveMapUv:a0&&q(O.emissiveMap.channel),metalnessMapUv:r0&&q(O.metalnessMap.channel),roughnessMapUv:ZJ&&q(O.roughnessMap.channel),anisotropyMapUv:VJ&&q(O.anisotropyMap.channel),clearcoatMapUv:A&&q(O.clearcoatMap.channel),clearcoatNormalMapUv:M&&q(O.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:h&&q(O.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:J0&&q(O.diffuseRoughnessMap.channel),iridescenceMapUv:e&&q(O.iridescenceMap.channel),iridescenceThicknessMapUv:Y0&&q(O.iridescenceThicknessMap.channel),sheenColorMapUv:E0&&q(O.sheenColorMap.channel),sheenRoughnessMapUv:l&&q(O.sheenRoughnessMap.channel),specularMapUv:o&&q(O.specularMap.channel),specularColorMapUv:G0&&q(O.specularColorMap.channel),specularIntensityMapUv:T&&q(O.specularIntensityMap.channel),transmissionMapUv:s&&q(O.transmissionMap.channel),thicknessMapUv:u&&q(O.thicknessMap.channel),alphaMapUv:H0&&q(O.alphaMap.channel),vertexTangents:!!C.attributes.tangent&&(h0||y),vertexNormals:!!C.attributes.normal,vertexColors:O.vertexColors,vertexAlphas:O.vertexColors===!0&&!!C.attributes.color&&C.attributes.color.itemSize===4,pointsUvs:S.isPoints===!0&&!!C.attributes.uv&&(x0||H0),fog:!!r,useFog:O.fog===!0,fogExp2:!!r&&r.isFogExp2,flatShading:O.wireframe===!1&&(O.flatShading===!0||C.attributes.normal===void 0&&h0===!1&&(O.isMeshLambertMaterial||O.isMeshPhongMaterial||O.isMeshStandardMaterial||O.isMeshPhysicalMaterial)),sizeAttenuation:O.sizeAttenuation===!0,logarithmicDepthBuffer:E,reversedDepthBuffer:L0,skinning:S.isSkinnedMesh===!0,hasPositionAttribute:C.attributes.position!==void 0,morphTargets:C.morphAttributes.position!==void 0,morphNormals:C.morphAttributes.normal!==void 0,morphColors:C.morphAttributes.color!==void 0,morphTargetsCount:Q0,morphTextureStride:B0,numSunLights:B.sun.length,numDirLights:B.directional.length,numPointLights:B.point.length,numSpotLights:B.spot.length,numSpotLightMaps:B.spotLightMap.length,numRectAreaLights:B.rectArea.length,numHemiLights:B.hemi.length,numSunLightShadows:B.sunShadowMap.length,numDirLightShadows:B.directionalShadowMap.length,numPointLightShadows:B.pointShadowMap.length,numSpotLightShadows:B.spotShadowMap.length,numSpotLightShadowsWithMaps:B.numSpotLightShadowsWithMaps,numLightProbes:B.numLightProbes,numLightProbeGrids:p.filter((M0)=>M0.texture!==null).length,numClippingPlanes:K.numPlanes,numClipIntersection:K.numIntersection,dithering:O.dithering,shadowMapEnabled:J.shadowMap.enabled&&w.length>0,shadowMapType:J.shadowMap.type,toneMapping:R0,decodeVideoTexture:x0&&O.map.isVideoTexture===!0&&t0.getTransfer(O.map.colorSpace)===EJ,decodeVideoTextureEmissive:a0&&O.emissiveMap.isVideoTexture===!0&&t0.getTransfer(O.emissiveMap.colorSpace)===EJ,premultipliedAlpha:O.premultipliedAlpha,doubleSided:O.side===N9,flipSided:O.side===lJ,useDepthPacking:O.depthPacking>=0,depthPacking:O.depthPacking||0,index0AttributeName:O.index0AttributeName,extensionClipCullDistance:T0&&O.extensions.clipCullDistance===!0&&$.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(T0&&O.extensions.multiDraw===!0||i0)&&$.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:$.has("KHR_parallel_shader_compile"),customProgramCacheKey:O.customProgramCacheKey()};return n0.vertexUv1s=X.has(1),n0.vertexUv2s=X.has(2),n0.vertexUv3s=X.has(3),X.clear(),n0}function V(O){let B=[];if(O.shaderID)B.push(O.shaderID);else B.push(O.customVertexShaderID),B.push(O.customFragmentShaderID);if(O.defines!==void 0)for(let w in O.defines)B.push(w),B.push(O.defines[w]);if(O.isRawShaderMaterial===!1)F(B,O),D(B,O),B.push(J.outputColorSpace);return B.push(O.customProgramCacheKey),B.join()}function F(O,B){O.push(B.precision),O.push(B.outputColorSpace),O.push(B.envMapMode),O.push(B.envMapPMREM),O.push(B.envMapMaxLod),O.push(B.envMapSize),O.push(B.mapUv),O.push(B.alphaMapUv),O.push(B.lightMapUv),O.push(B.aoMapUv),O.push(B.bumpMapUv),O.push(B.normalMapUv),O.push(B.displacementMapUv),O.push(B.emissiveMapUv),O.push(B.metalnessMapUv),O.push(B.roughnessMapUv),O.push(B.anisotropyMapUv),O.push(B.clearcoatMapUv),O.push(B.clearcoatNormalMapUv),O.push(B.clearcoatRoughnessMapUv),O.push(B.diffuseRoughnessMapUv),O.push(B.iridescenceMapUv),O.push(B.iridescenceThicknessMapUv),O.push(B.sheenColorMapUv),O.push(B.sheenRoughnessMapUv),O.push(B.specularMapUv),O.push(B.specularColorMapUv),O.push(B.specularIntensityMapUv),O.push(B.transmissionMapUv),O.push(B.thicknessMapUv),O.push(B.combine),O.push(B.fogExp2),O.push(B.sizeAttenuation),O.push(B.morphTargetsCount),O.push(B.numSunLights),O.push(B.numDirLights),O.push(B.numPointLights),O.push(B.numSpotLights),O.push(B.numSpotLightMaps),O.push(B.numHemiLights),O.push(B.numRectAreaLights),O.push(B.numSunLightShadows),O.push(B.numDirLightShadows),O.push(B.numPointLightShadows),O.push(B.numSpotLightShadows),O.push(B.numSpotLightShadowsWithMaps),O.push(B.numLightProbes),O.push(B.numLightProbeGrids),O.push(B.shadowMapType),O.push(B.toneMapping),O.push(B.numClippingPlanes),O.push(B.numClipIntersection),O.push(B.depthPacking)}function D(O,B){if(H.disableAll(),B.instancing)H.enable(0);if(B.instancingColor)H.enable(1);if(B.instancingMorph)H.enable(2);if(B.matcap)H.enable(3);if(B.envMap)H.enable(4);if(B.normalMapObjectSpace)H.enable(5);if(B.normalMapTangentSpace)H.enable(6);if(B.clearcoat)H.enable(7);if(B.iridescence)H.enable(8);if(B.alphaTest)H.enable(9);if(B.vertexColors)H.enable(10);if(B.vertexAlphas)H.enable(11);if(B.vertexUv1s)H.enable(12);if(B.vertexUv2s)H.enable(13);if(B.vertexUv3s)H.enable(14);if(B.vertexTangents)H.enable(15);if(B.anisotropy)H.enable(16);if(B.alphaHash)H.enable(17);if(B.batching)H.enable(18);if(B.dispersion)H.enable(19);if(B.retroreflection)H.enable(24);if(B.diffuseRoughness)H.enable(25);if(B.batchingColor)H.enable(20);if(B.gradientMap)H.enable(21);if(B.packedNormalMap)H.enable(22);if(B.vertexNormals)H.enable(23);if(O.push(H.mask),H.disableAll(),B.fog)H.enable(0);if(B.useFog)H.enable(1);if(B.flatShading)H.enable(2);if(B.logarithmicDepthBuffer)H.enable(3);if(B.reversedDepthBuffer)H.enable(4);if(B.skinning)H.enable(5);if(B.morphTargets)H.enable(6);if(B.morphNormals)H.enable(7);if(B.morphColors)H.enable(8);if(B.premultipliedAlpha)H.enable(9);if(B.shadowMapEnabled)H.enable(10);if(B.doubleSided)H.enable(11);if(B.flipSided)H.enable(12);if(B.useDepthPacking)H.enable(13);if(B.dithering)H.enable(14);if(B.transmission)H.enable(15);if(B.sheen)H.enable(16);if(B.opaque)H.enable(17);if(B.pointsUvs)H.enable(18);if(B.decodeVideoTexture)H.enable(19);if(B.decodeVideoTextureEmissive)H.enable(20);if(B.alphaToCoverage)H.enable(21);if(B.numLightProbeGrids>0)H.enable(22);if(B.hasPositionAttribute)H.enable(23);O.push(H.mask)}function I(O){let B=N[O.type],w;if(B){let f=O9[B];w=iK.clone(f.uniforms)}else w=O.uniforms;return w}function z(O,B){let w=G.get(B);if(w!==void 0)++w.usedTimes;else w=new ME(J,B,O,Z),U.push(w),G.set(B,w);return w}function L(O){if(--O.usedTimes===0){let B=U.indexOf(O);U[B]=U[U.length-1],U.pop(),G.delete(O.cacheKey),O.destroy()}}function _(O){Y.remove(O)}function P(){Y.dispose()}return{getParameters:R,getProgramCacheKey:V,getUniforms:I,acquireProgram:z,releaseProgram:L,releaseShaderCache:_,programs:U,dispose:P}}function BE(){let J=new WeakMap;function Q(H){return J.has(H)}function $(H){let Y=J.get(H);if(Y===void 0)Y={},J.set(H,Y);return Y}function W(H){J.delete(H)}function Z(H,Y,X){J.get(H)[Y]=X}function K(){J=new WeakMap}return{has:Q,get:$,remove:W,update:Z,dispose:K}}function zE(J,Q){if(J.groupOrder!==Q.groupOrder)return J.groupOrder-Q.groupOrder;else if(J.renderOrder!==Q.renderOrder)return J.renderOrder-Q.renderOrder;else if(J.material.id!==Q.material.id)return J.material.id-Q.material.id;else if(J.materialVariant!==Q.materialVariant)return J.materialVariant-Q.materialVariant;else if(J.z!==Q.z)return J.z-Q.z;else return J.id-Q.id}function mH(J,Q){if(J.groupOrder!==Q.groupOrder)return J.groupOrder-Q.groupOrder;else if(J.renderOrder!==Q.renderOrder)return J.renderOrder-Q.renderOrder;else if(J.z!==Q.z)return Q.z-J.z;else return J.id-Q.id}function lH(){let J=[],Q=0,$=[],W=[],Z=[];function K(){Q=0,$.length=0,W.length=0,Z.length=0}function H(N){let q=0;if(N.isInstancedMesh)q+=2;if(N.isSkinnedMesh)q+=1;return q}function Y(N,q,R,V,F,D){let I=J[Q];if(I===void 0)I={id:N.id,object:N,geometry:q,material:R,materialVariant:H(N),groupOrder:V,renderOrder:N.renderOrder,z:F,group:D},J[Q]=I;else I.id=N.id,I.object=N,I.geometry=q,I.material=R,I.materialVariant=H(N),I.groupOrder=V,I.renderOrder=N.renderOrder,I.z=F,I.group=D;return Q++,I}function X(N,q,R,V,F,D,I){if(I.reversedDepth===!0)F=-F;let z=Y(N,q,R,V,F,D);if(R.transmission>0)W.push(z);else if(R.transparent===!0)Z.push(z);else $.push(z)}function U(N,q,R,V,F,D){let I=Y(N,q,R,V,F,D);if(R.transmission>0)W.unshift(I);else if(R.transparent===!0)Z.unshift(I);else $.unshift(I)}function G(N,q){if($.length>1)$.sort(N||zE);if(W.length>1)W.sort(q||mH);if(Z.length>1)Z.sort(q||mH)}function E(){for(let N=Q,q=J.length;N<q;N++){let R=J[N];if(R.id===null)break;R.id=null,R.object=null,R.geometry=null,R.material=null,R.group=null}}return{opaque:$,transmissive:W,transparent:Z,init:K,push:X,unshift:U,finish:E,sort:G}}function IE(){let J=new WeakMap;function Q(W,Z){let K=J.get(W),H;if(K===void 0)H=new lH,J.set(W,[H]);else if(Z>=K.length)H=new lH,K.push(H);else H=K[Z];return H}function $(){J=new WeakMap}return{get:Q,dispose:$}}function AE(){let J={};return{get:function(Q){if(J[Q.id]!==void 0)return J[Q.id];let $;switch(Q.type){case"SunLight":case"DirectionalLight":$={direction:new v,color:new g0};break;case"SpotLight":$={position:new v,direction:new v,color:new g0,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":$={position:new v,color:new g0,distance:0,decay:0};break;case"HemisphereLight":$={direction:new v,skyColor:new g0,groundColor:new g0};break;case"RectAreaLight":$={color:new g0,position:new v,halfWidth:new v,halfHeight:new v};break}return J[Q.id]=$,$}}}function _E(){let J={};return{get:function(Q){if(J[Q.id]!==void 0)return J[Q.id];let $;switch(Q.type){case"SunLight":case"DirectionalLight":$={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new X0};break;case"SpotLight":$={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new X0};break;case"PointLight":$={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new X0,shadowCameraNear:1,shadowCameraFar:1000};break}return J[Q.id]=$,$}}}var PE=0;function CE(J,Q){return(Q.castShadow?2:0)-(J.castShadow?2:0)+(Q.map?1:0)-(J.map?1:0)}function wE(J){let Q=new AE,$=_E(),W={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let U=0;U<9;U++)W.probe.push(new v);let Z=new v,K=new s0,H=new s0;function Y(U){let G=0,E=0,N=0;for(let p=0;p<9;p++)W.probe[p].set(0,0,0);let q=0,R=0,V=0,F=0,D=0,I=0,z=0,L=0,_=0,P=0,O=0,B=0,w=0,f=0;U.sort(CE);for(let p=0,r=U.length;p<r;p++){let C=U[p],c=C.color,n=C.intensity,x=C.distance,Z0=null;if(C.shadow&&C.shadow.map)if(C.shadow.map.texture.format===Y8)Z0=C.shadow.map.texture;else Z0=C.shadow.map.depthTexture||C.shadow.map.texture;if(C.isAmbientLight)G+=c.r*n,E+=c.g*n,N+=c.b*n;else if(C.isLightProbe){for(let d=0;d<9;d++)W.probe[d].addScaledVector(C.sh.coefficients[d],n);f++}else if(C.isSunLight){let d=Q.get(C);if(d.color.copy(C.color).multiplyScalar(C.intensity),C.castShadow){let a=C.shadow,Q0=$.get(C);Q0.shadowIntensity=a.intensity,Q0.shadowBias=a.bias,Q0.shadowNormalBias=a.normalBias,Q0.shadowRadius=a.radius,Q0.shadowMapSize.copy(a.mapSize).multiply(a.getFrameExtents()),W.sunShadow[R]=Q0,W.sunShadowMap[R]=Z0;let B0=a.getViewportCount();for(let i=0;i<B0;i++)W.sunShadowMatrix[V+i]=a.getMatrix(i),W.sunShadowCascade[V+i]=a._cascadeData[i];V+=B0,R++}W.sun[q]=d,q++}else if(C.isDirectionalLight){let d=Q.get(C);if(d.color.copy(C.color).multiplyScalar(C.intensity),C.castShadow){let a=C.shadow,Q0=$.get(C);Q0.shadowIntensity=a.intensity,Q0.shadowBias=a.bias,Q0.shadowNormalBias=a.normalBias,Q0.shadowRadius=a.radius,Q0.shadowMapSize=a.mapSize,W.directionalShadow[F]=Q0,W.directionalShadowMap[F]=Z0,W.directionalShadowMatrix[F]=C.shadow.matrix,_++}W.directional[F]=d,F++}else if(C.isSpotLight){let d=Q.get(C);d.position.setFromMatrixPosition(C.matrixWorld),d.color.copy(c).multiplyScalar(n),d.distance=x,d.coneCos=Math.cos(C.angle),d.penumbraCos=Math.cos(C.angle*(1-C.penumbra)),d.decay=C.decay,W.spot[I]=d;let a=C.shadow;if(C.map){if(W.spotLightMap[B]=C.map,B++,a.updateMatrices(C),C.castShadow)w++}if(W.spotLightMatrix[I]=a.matrix,C.castShadow){let Q0=$.get(C);Q0.shadowIntensity=a.intensity,Q0.shadowBias=a.bias,Q0.shadowNormalBias=a.normalBias,Q0.shadowRadius=a.radius,Q0.shadowMapSize=a.mapSize,W.spotShadow[I]=Q0,W.spotShadowMap[I]=Z0,O++}I++}else if(C.isRectAreaLight){let d=Q.get(C);d.color.copy(c).multiplyScalar(n),d.halfWidth.set(C.width*0.5,0,0),d.halfHeight.set(0,C.height*0.5,0),W.rectArea[z]=d,z++}else if(C.isPointLight){let d=Q.get(C);if(d.color.copy(C.color).multiplyScalar(C.intensity),d.distance=C.distance,d.decay=C.decay,C.castShadow){let a=C.shadow,Q0=$.get(C);Q0.shadowIntensity=a.intensity,Q0.shadowBias=a.bias,Q0.shadowNormalBias=a.normalBias,Q0.shadowRadius=a.radius,Q0.shadowMapSize=a.mapSize,Q0.shadowCameraNear=a.camera.near,Q0.shadowCameraFar=a.camera.far,W.pointShadow[D]=Q0,W.pointShadowMap[D]=Z0,W.pointShadowMatrix[D]=C.shadow.matrix,P++}W.point[D]=d,D++}else if(C.isHemisphereLight){let d=Q.get(C);d.skyColor.copy(C.color).multiplyScalar(n),d.groundColor.copy(C.groundColor).multiplyScalar(n),W.hemi[L]=d,L++}}if(z>0)if(J.has("OES_texture_float_linear")===!0)W.rectAreaLTC1=O0.LTC_FLOAT_1,W.rectAreaLTC2=O0.LTC_FLOAT_2;else W.rectAreaLTC1=O0.LTC_HALF_1,W.rectAreaLTC2=O0.LTC_HALF_2;W.ambient[0]=G,W.ambient[1]=E,W.ambient[2]=N;let S=W.hash;if(S.sunLength!==q||S.directionalLength!==F||S.pointLength!==D||S.spotLength!==I||S.rectAreaLength!==z||S.hemiLength!==L||S.numSunShadows!==R||S.numDirectionalShadows!==_||S.numPointShadows!==P||S.numSpotShadows!==O||S.numSpotMaps!==B||S.numLightProbes!==f)W.sun.length=q,W.directional.length=F,W.spot.length=I,W.rectArea.length=z,W.point.length=D,W.hemi.length=L,W.sunShadow.length=R,W.sunShadowMap.length=R,W.sunShadowMatrix.length=V,W.sunShadowCascade.length=V,W.directionalShadow.length=_,W.directionalShadowMap.length=_,W.directionalShadowMatrix.length=_,W.pointShadow.length=P,W.pointShadowMap.length=P,W.pointShadowMatrix.length=P,W.spotShadow.length=O,W.spotShadowMap.length=O,W.spotLightMatrix.length=O+B-w,W.spotLightMap.length=B,W.numSpotLightShadowsWithMaps=w,W.numLightProbes=f,S.sunLength=q,S.directionalLength=F,S.pointLength=D,S.spotLength=I,S.rectAreaLength=z,S.hemiLength=L,S.numSunShadows=R,S.numDirectionalShadows=_,S.numPointShadows=P,S.numSpotShadows=O,S.numSpotMaps=B,S.numLightProbes=f,W.version=PE++}function X(U,G){let E=0,N=0,q=0,R=0,V=0,F=0,D=G.matrixWorldInverse;for(let I=0,z=U.length;I<z;I++){let L=U[I];if(L.isSunLight){let _=W.sun[E];_.direction.setFromMatrixPosition(L.matrixWorld),_.direction.transformDirection(D),E++}else if(L.isDirectionalLight){let _=W.directional[N];_.direction.setFromMatrixPosition(L.matrixWorld),Z.setFromMatrixPosition(L.target.matrixWorld),_.direction.sub(Z),_.direction.transformDirection(D),N++}else if(L.isSpotLight){let _=W.spot[R];_.position.setFromMatrixPosition(L.matrixWorld),_.position.applyMatrix4(D),_.direction.setFromMatrixPosition(L.matrixWorld),Z.setFromMatrixPosition(L.target.matrixWorld),_.direction.sub(Z),_.direction.transformDirection(D),R++}else if(L.isRectAreaLight){let _=W.rectArea[V];_.position.setFromMatrixPosition(L.matrixWorld),_.position.applyMatrix4(D),H.identity(),K.copy(L.matrixWorld),K.premultiply(D),H.extractRotation(K),_.halfWidth.set(L.width*0.5,0,0),_.halfHeight.set(0,L.height*0.5,0),_.halfWidth.applyMatrix4(H),_.halfHeight.applyMatrix4(H),V++}else if(L.isPointLight){let _=W.point[q];_.position.setFromMatrixPosition(L.matrixWorld),_.position.applyMatrix4(D),q++}else if(L.isHemisphereLight){let _=W.hemi[F];_.direction.setFromMatrixPosition(L.matrixWorld),_.direction.transformDirection(D),F++}}}return{setup:Y,setupView:X,state:W}}function dH(J){let Q=new wE(J),$=[],W=[],Z=[];function K(E){G.camera=E,$.length=0,W.length=0,Z.length=0}function H(E){if(E.isLightProbeGrid)Z.push(E);else $.push(E)}function Y(E){W.push(E)}function X(){Q.setup($),Z.sort((E,N)=>E.priority-N.priority||E.id-N.id)}function U(E){Q.setupView($,E)}let G={lightsArray:$,shadowsArray:W,lightProbeGridArray:Z,camera:null,lights:Q,transmissionRenderTarget:{},textureUnits:0};return{init:K,state:G,setupLights:X,setupLightsView:U,pushLight:H,pushShadow:Y}}function TE(J){let Q=new WeakMap;function $(Z,K=0){let H=Q.get(Z),Y;if(H===void 0)Y=new dH(J),Q.set(Z,[Y]);else if(K>=H.length)Y=new dH(J),H.push(Y);else Y=H[K];return Y}function W(){Q=new WeakMap}return{get:$,dispose:W}}var SE=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,jE=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,yE=[new v(1,0,0),new v(-1,0,0),new v(0,1,0),new v(0,-1,0),new v(0,0,1),new v(0,0,-1)],vE=[new v(0,-1,0),new v(0,-1,0),new v(0,0,1),new v(0,0,-1),new v(0,-1,0),new v(0,-1,0)],uH=new s0,V7=new v,kW=new v;function fE(J,Q,$){let W=new x9,Z=new X0,K=new X0,H=new GJ,Y=new ZW,X=new KW,U={},G=$.maxTextureSize,E={[f8]:lJ,[lJ]:f8,[N9]:N9},N=new w9({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new X0},radius:{value:4}},vertexShader:SE,fragmentShader:jE}),q=N.clone();q.defines.HORIZONTAL_PASS=1;let R=new zJ;R.setAttribute("position",new nJ(new Float32Array([-1,-1,0.5,3,-1,0.5,-1,3,0.5]),3));let V=new dJ(R,N),F=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=H7;let D=this.type;this.render=function(P,O,B){if(F.enabled===!1)return;if(F.autoUpdate===!1&&F.needsUpdate===!1)return;if(P.length===0)return;if(this.type===yZ)w0("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=H7;let w=J.getRenderTarget(),f=J.getActiveCubeFace(),S=J.getActiveMipmapLevel(),p=J.state;if(p.setBlending(K8),p.buffers.depth.getReversed()===!0)p.buffers.color.setClear(0,0,0,0);else p.buffers.color.setClear(1,1,1,1);p.buffers.depth.setTest(!0),p.setScissorTest(!1);let r=D!==this.type;if(r)O.traverse(function(C){if(C.material)if(Array.isArray(C.material))C.material.forEach((c)=>c.needsUpdate=!0);else C.material.needsUpdate=!0});for(let C=0,c=P.length;C<c;C++){let n=P[C],x=n.shadow;if(x===void 0){w0("WebGLShadowMap:",n,"has no shadow.");continue}if(x.autoUpdate===!1&&x.needsUpdate===!1)continue;Z.copy(x.mapSize);let Z0=x.getFrameExtents();if(Z.multiply(Z0),K.copy(x.mapSize),Z.x>G||Z.y>G){if(Z.x>G)K.x=Math.floor(G/Z0.x),Z.x=K.x*Z0.x,x.mapSize.x=K.x;if(Z.y>G)K.y=Math.floor(G/Z0.y),Z.y=K.y*Z0.y,x.mapSize.y=K.y}let d=J.state.buffers.depth.getReversed();if(x.camera._reversedDepth=d,x.map===null||r===!0){if(x.map!==null){if(x.map.depthTexture!==null)x.map.depthTexture.dispose(),x.map.depthTexture=null;x.map.dispose()}if(this.type===v8){if(n.isPointLight){w0("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}x.map=new tJ(Z.x,Z.y,{format:Y8,type:q9,minFilter:rJ,magFilter:rJ,generateMipmaps:!1}),x.map.texture.name=n.name+".shadowMap",x.map.depthTexture=new d9(Z.x,Z.y,_9),x.map.depthTexture.name=n.name+".shadowMapDepth",x.map.depthTexture.format=x8,x.map.depthTexture.compareFunction=null,x.map.depthTexture.minFilter=g9,x.map.depthTexture.magFilter=g9}else{if(n.isPointLight)x.map=new b6(Z.x),x.map.depthTexture=new z6(Z.x,m9);else x.map=new tJ(Z.x,Z.y),x.map.depthTexture=new d9(Z.x,Z.y,m9);if(x.map.depthTexture.name=n.name+".shadowMap",x.map.depthTexture.format=x8,this.type===H7)x.map.depthTexture.compareFunction=d?B$:V$,x.map.depthTexture.minFilter=rJ,x.map.depthTexture.magFilter=rJ;else x.map.depthTexture.compareFunction=null,x.map.depthTexture.minFilter=g9,x.map.depthTexture.magFilter=g9}x.camera.updateProjectionMatrix()}if(x.map.isWebGLCubeRenderTarget!==!0&&(x.map.width!==Z.x||x.map.height!==Z.y))x.map.setSize(Z.x,Z.y);let a=x.map.isWebGLCubeRenderTarget?6:x.getViewportCount();if(n.isPointLight!==!0)x.updateMatrices(n,B);let Q0=(x.camera.layers.mask&4294967294)!==0?x.camera.layers:B.layers;for(let B0=0;B0<a;B0++){let i=x.getCamera(B0);if(n.isPointLight){let{camera:$0,matrix:I0}=x,y0=n.distance||$0.far;if(y0!==$0.far)$0.far=y0,$0.updateProjectionMatrix();V7.setFromMatrixPosition(n.matrixWorld),$0.position.copy(V7),kW.copy($0.position),kW.add(yE[B0]),$0.up.copy(vE[B0]),$0.lookAt(kW),$0.updateMatrixWorld(),I0.makeTranslation(-V7.x,-V7.y,-V7.z),uH.multiplyMatrices($0.projectionMatrix,$0.matrixWorldInverse),x._frustum.setFromProjectionMatrix(uH,$0.coordinateSystem,$0.reversedDepth)}if(x.map.isWebGLCubeRenderTarget)J.setRenderTarget(x.map,B0),J.clear();else{if(B0===0)J.setRenderTarget(x.map),J.clear();let $0=x.getViewport(B0);H.set(K.x*$0.x,K.y*$0.y,K.x*$0.z,K.y*$0.w),p.viewport(H)}W=x.getFrustum(B0),L(O,B,i,n,Q0,this.type)}if(x.isPointLightShadow!==!0&&this.type===v8)I(x,B);x.needsUpdate=!1}D=this.type,F.needsUpdate=!1,J.setRenderTarget(w,f,S)};function I(P,O){let B=Q.update(V);if(N.defines.VSM_SAMPLES!==P.blurSamples)N.defines.VSM_SAMPLES=P.blurSamples,q.defines.VSM_SAMPLES=P.blurSamples,N.needsUpdate=!0,q.needsUpdate=!0;if(P.mapPass===null)P.mapPass=new tJ(Z.x,Z.y,{format:Y8,type:q9});else if(P.mapPass.width!==P.map.width||P.mapPass.height!==P.map.height)P.mapPass.setSize(P.map.width,P.map.height);N.uniforms.shadow_pass.value=P.map.depthTexture,N.uniforms.resolution.value.set(P.map.width,P.map.height),N.uniforms.radius.value=P.radius,J.setRenderTarget(P.mapPass),J.clear(),J.renderBufferDirect(O,null,B,N,V,null),q.uniforms.shadow_pass.value=P.mapPass.texture,q.uniforms.resolution.value.set(P.map.width,P.map.height),q.uniforms.radius.value=P.radius,J.setRenderTarget(P.map),J.clear(),J.renderBufferDirect(O,null,B,q,V,null)}function z(P,O,B,w){let f=null,S=B.isPointLight===!0?P.customDistanceMaterial:P.customDepthMaterial;if(S!==void 0)f=S;else if(f=B.isPointLight===!0?X:Y,J.localClippingEnabled&&O.clipShadows===!0&&Array.isArray(O.clippingPlanes)&&O.clippingPlanes.length!==0||O.displacementMap&&O.displacementScale!==0||O.alphaMap&&O.alphaTest>0||O.map&&O.alphaTest>0||O.alphaToCoverage===!0){let p=f.uuid,r=O.uuid,C=U[p];if(C===void 0)C={},U[p]=C;let c=C[r];if(c===void 0)c=f.clone(),C[r]=c,O.addEventListener("dispose",_);f=c}if(f.visible=O.visible,f.wireframe=O.wireframe,w===v8)f.side=O.shadowSide!==null?O.shadowSide:O.side;else f.side=O.shadowSide!==null?O.shadowSide:E[O.side];if(f.alphaMap=O.alphaMap,f.alphaTest=O.alphaToCoverage===!0?0.5:O.alphaTest,f.map=O.map,f.clipShadows=O.clipShadows,f.clippingPlanes=O.clippingPlanes,f.clipIntersection=O.clipIntersection,f.displacementMap=O.displacementMap,f.displacementScale=O.displacementScale,f.displacementBias=O.displacementBias,f.wireframeLinewidth=O.wireframeLinewidth,f.linewidth=O.linewidth,B.isPointLight===!0&&f.isMeshDistanceMaterial===!0){let p=J.properties.get(f);p.light=B}return f}function L(P,O,B,w,f,S){if(P.visible===!1)return;if(P.layers.test(f)&&(P.isMesh||P.isLine||P.isPoints)){if((P.castShadow||P.receiveShadow&&S===v8)&&(!P.frustumCulled||P.intersectsFrustum(W))){P.modelViewMatrix.multiplyMatrices(B.matrixWorldInverse,P.matrixWorld);let C=Q.update(P),c=P.material;if(Array.isArray(c)){let n=C.groups;for(let x=0,Z0=n.length;x<Z0;x++){let d=n[x],a=c[d.materialIndex];if(a&&a.visible){let Q0=z(P,a,w,S);P.onBeforeShadow(J,P,O,B,C,Q0,d),J.renderBufferDirect(B,null,C,Q0,P,d),P.onAfterShadow(J,P,O,B,C,Q0,d)}}}else if(c.visible){let n=z(P,c,w,S);P.onBeforeShadow(J,P,O,B,C,n,null),J.renderBufferDirect(B,null,C,n,P,null),P.onAfterShadow(J,P,O,B,C,n,null)}}}let r=P.children;for(let C=0,c=r.length;C<c;C++)L(r[C],O,B,w,f,S)}function _(P){P.target.removeEventListener("dispose",_);for(let B in U){let w=U[B],f=P.target.uuid;if(f in w)w[f].dispose(),delete w[f]}}}function hE(J,Q){function $(){let T=!1,s=new GJ,u=null,W0=new GJ(0,0,0,0);return{setMask:function(H0){if(u!==H0&&!T)J.colorMask(H0,H0,H0,H0),u=H0},setLocked:function(H0){T=H0},setClear:function(H0,F0,j0,T0,R0){if(R0===!0)H0*=T0,F0*=T0,j0*=T0;if(s.set(H0,F0,j0,T0),W0.equals(s)===!1)J.clearColor(H0,F0,j0,T0),W0.copy(s)},reset:function(){T=!1,u=null,W0.set(-1,0,0,0)}}}function W(){let T=!1,s=!1,u=null,W0=null,H0=null;return{setReversed:function(F0){if(s!==F0){let j0=Q.get("EXT_clip_control");if(F0)j0.clipControlEXT(j0.LOWER_LEFT_EXT,j0.ZERO_TO_ONE_EXT);else j0.clipControlEXT(j0.LOWER_LEFT_EXT,j0.NEGATIVE_ONE_TO_ONE_EXT);s=F0;let T0=H0;H0=null,this.setClear(T0)}},getReversed:function(){return s},setTest:function(F0){if(F0)L0(J.DEPTH_TEST);else $J(J.DEPTH_TEST)},setMask:function(F0){if(u!==F0&&!T)J.depthMask(F0),u=F0},setFunc:function(F0){if(s)F0=TK[F0];if(W0!==F0){switch(F0){case JK:J.depthFunc(J.NEVER);break;case QK:J.depthFunc(J.ALWAYS);break;case $K:J.depthFunc(J.LESS);break;case CQ:J.depthFunc(J.LEQUAL);break;case WK:J.depthFunc(J.EQUAL);break;case ZK:J.depthFunc(J.GEQUAL);break;case KK:J.depthFunc(J.GREATER);break;case HK:J.depthFunc(J.NOTEQUAL);break;default:J.depthFunc(J.LEQUAL)}W0=F0}},setLocked:function(F0){T=F0},setClear:function(F0){if(H0!==F0){if(H0=F0,s)F0=1-F0;J.clearDepth(F0)}},reset:function(){T=!1,u=null,W0=null,H0=null,s=!1}}}function Z(){let T=!1,s=null,u=null,W0=null,H0=null,F0=null,j0=null,T0=null,R0=null;return{setTest:function(f0){if(!T)if(f0)L0(J.STENCIL_TEST);else $J(J.STENCIL_TEST)},setMask:function(f0){if(s!==f0&&!T)J.stencilMask(f0),s=f0},setFunc:function(f0,n0,M0){if(u!==f0||W0!==n0||H0!==M0)J.stencilFunc(f0,n0,M0),u=f0,W0=n0,H0=M0},setOp:function(f0,n0,M0){if(F0!==f0||j0!==n0||T0!==M0)J.stencilOp(f0,n0,M0),F0=f0,j0=n0,T0=M0},setLocked:function(f0){T=f0},setClear:function(f0){if(R0!==f0)J.clearStencil(f0),R0=f0},reset:function(){T=!1,s=null,u=null,W0=null,H0=null,F0=null,j0=null,T0=null,R0=null}}}let K=new $,H=new W,Y=new Z,X={},U=new WeakMap,G={},E={},N={},q=new WeakMap,R=[],V=null,F=!1,D=null,I=null,z=null,L=null,_=null,P=null,O=null,B=new g0(0,0,0),w=0,f=!1,S=null,p=null,r=null,C=null,c=null,n=J.getParameter(J.MAX_COMBINED_TEXTURE_IMAGE_UNITS),x=!1,Z0=0,d=J.getParameter(J.VERSION);if(d.indexOf("WebGL")!==-1)Z0=parseFloat(/^WebGL (\d)/.exec(d)[1]),x=Z0>=1;else if(d.indexOf("OpenGL ES")!==-1)Z0=parseFloat(/^OpenGL ES (\d)/.exec(d)[1]),x=Z0>=2;let a=null,Q0={},B0=J.getParameter(J.SCISSOR_BOX),i=J.getParameter(J.VIEWPORT),$0=new GJ().fromArray(B0),I0=new GJ().fromArray(i);function y0(T,s,u,W0){let H0=new Uint8Array(4),F0=J.createTexture();J.bindTexture(T,F0),J.texParameteri(T,J.TEXTURE_MIN_FILTER,J.NEAREST),J.texParameteri(T,J.TEXTURE_MAG_FILTER,J.NEAREST);for(let j0=0;j0<u;j0++)if(T===J.TEXTURE_3D||T===J.TEXTURE_2D_ARRAY)J.texImage3D(s,0,J.RGBA,1,1,W0,0,J.RGBA,J.UNSIGNED_BYTE,H0);else J.texImage2D(s+j0,0,J.RGBA,1,1,0,J.RGBA,J.UNSIGNED_BYTE,H0);return F0}let v0={};v0[J.TEXTURE_2D]=y0(J.TEXTURE_2D,J.TEXTURE_2D,1),v0[J.TEXTURE_CUBE_MAP]=y0(J.TEXTURE_CUBE_MAP,J.TEXTURE_CUBE_MAP_POSITIVE_X,6),v0[J.TEXTURE_2D_ARRAY]=y0(J.TEXTURE_2D_ARRAY,J.TEXTURE_2D_ARRAY,1,1),v0[J.TEXTURE_3D]=y0(J.TEXTURE_3D,J.TEXTURE_3D,1,1),K.setClear(0,0,0,1),H.setClear(1),Y.setClear(0),L0(J.DEPTH_TEST),H.setFunc(CQ),V0(!1),h0(IQ),L0(J.CULL_FACE),U0(K8);function L0(T){if(G[T]!==!0)J.enable(T),G[T]=!0}function $J(T){if(G[T]!==!1)J.disable(T),G[T]=!1}function i0(T,s){if(N[T]!==s){if(J.bindFramebuffer(T,s),N[T]=s,T===J.DRAW_FRAMEBUFFER)N[J.FRAMEBUFFER]=s;if(T===J.FRAMEBUFFER)N[J.DRAW_FRAMEBUFFER]=s;return!0}return!1}function x0(T,s){let u=R,W0=!1;if(T){if(u=q.get(s),u===void 0)u=[],q.set(s,u);let H0=T.textures;if(u.length!==H0.length||u[0]!==J.COLOR_ATTACHMENT0){for(let F0=0,j0=H0.length;F0<j0;F0++)u[F0]=J.COLOR_ATTACHMENT0+F0;u.length=H0.length,W0=!0}}else if(u[0]!==J.BACK)u[0]=J.BACK,W0=!0;if(W0)J.drawBuffers(u)}function QJ(T){if(V!==T)return J.useProgram(T),V=T,!0;return!1}let t={[h8]:J.FUNC_ADD,[fZ]:J.FUNC_SUBTRACT,[hZ]:J.FUNC_REVERSE_SUBTRACT};t[bZ]=J.MIN,t[xZ]=J.MAX;let K0={[gZ]:J.ZERO,[pZ]:J.ONE,[mZ]:J.SRC_COLOR,[dZ]:J.SRC_ALPHA,[oZ]:J.SRC_ALPHA_SATURATE,[sZ]:J.DST_COLOR,[cZ]:J.DST_ALPHA,[lZ]:J.ONE_MINUS_SRC_COLOR,[uZ]:J.ONE_MINUS_SRC_ALPHA,[iZ]:J.ONE_MINUS_DST_COLOR,[nZ]:J.ONE_MINUS_DST_ALPHA,[aZ]:J.CONSTANT_COLOR,[rZ]:J.ONE_MINUS_CONSTANT_COLOR,[tZ]:J.CONSTANT_ALPHA,[eZ]:J.ONE_MINUS_CONSTANT_ALPHA};function U0(T,s,u,W0,H0,F0,j0,T0,R0,f0){if(T===K8){if(F===!0)$J(J.BLEND),F=!1;return}if(F===!1)L0(J.BLEND),F=!0;if(T!==vZ){if(T!==D||f0!==f){if(I!==h8||_!==h8)J.blendEquation(J.FUNC_ADD),I=h8,_=h8;if(f0)switch(T){case Y7:J.blendFuncSeparate(J.ONE,J.ONE_MINUS_SRC_ALPHA,J.ONE,J.ONE_MINUS_SRC_ALPHA);break;case AQ:J.blendFunc(J.ONE,J.ONE);break;case _Q:J.blendFuncSeparate(J.ZERO,J.ONE_MINUS_SRC_COLOR,J.ZERO,J.ONE);break;case PQ:J.blendFuncSeparate(J.DST_COLOR,J.ONE_MINUS_SRC_ALPHA,J.ZERO,J.ONE);break;default:p0("WebGLState: Invalid blending: ",T);break}else switch(T){case Y7:J.blendFuncSeparate(J.SRC_ALPHA,J.ONE_MINUS_SRC_ALPHA,J.ONE,J.ONE_MINUS_SRC_ALPHA);break;case AQ:J.blendFuncSeparate(J.SRC_ALPHA,J.ONE,J.ONE,J.ONE);break;case _Q:p0("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case PQ:p0("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:p0("WebGLState: Invalid blending: ",T);break}z=null,L=null,P=null,O=null,B.set(0,0,0),w=0,D=T,f=f0}return}if(H0=H0||s,F0=F0||u,j0=j0||W0,s!==I||H0!==_)J.blendEquationSeparate(t[s],t[H0]),I=s,_=H0;if(u!==z||W0!==L||F0!==P||j0!==O)J.blendFuncSeparate(K0[u],K0[W0],K0[F0],K0[j0]),z=u,L=W0,P=F0,O=j0;if(T0.equals(B)===!1||R0!==w)J.blendColor(T0.r,T0.g,T0.b,R0),B.copy(T0),w=R0;D=T,f=!1}function z0(T,s){T.side===N9?$J(J.CULL_FACE):L0(J.CULL_FACE);let u=T.side===lJ;if(s)u=!u;V0(u),T.blending===Y7&&T.transparent===!1?U0(K8):U0(T.blending,T.blendEquation,T.blendSrc,T.blendDst,T.blendEquationAlpha,T.blendSrcAlpha,T.blendDstAlpha,T.blendColor,T.blendAlpha,T.premultipliedAlpha),H.setFunc(T.depthFunc),H.setTest(T.depthTest),H.setMask(T.depthWrite),K.setMask(T.colorWrite);let W0=T.stencilWrite;if(Y.setTest(W0),W0)Y.setMask(T.stencilWriteMask),Y.setFunc(T.stencilFunc,T.stencilRef,T.stencilFuncMask),Y.setOp(T.stencilFail,T.stencilZFail,T.stencilZPass);a0(T.polygonOffset,T.polygonOffsetFactor,T.polygonOffsetUnits),T.alphaToCoverage===!0?L0(J.SAMPLE_ALPHA_TO_COVERAGE):$J(J.SAMPLE_ALPHA_TO_COVERAGE)}function V0(T){if(S!==T){if(T)J.frontFace(J.CW);else J.frontFace(J.CCW);S=T}}function h0(T){if(T!==SZ){if(L0(J.CULL_FACE),T!==p)if(T===IQ)J.cullFace(J.BACK);else if(T===jZ)J.cullFace(J.FRONT);else J.cullFace(J.FRONT_AND_BACK)}else $J(J.CULL_FACE);p=T}function S0(T){if(T!==r){if(x)J.lineWidth(T);r=T}}function a0(T,s,u){if(T){if(L0(J.POLYGON_OFFSET_FILL),C!==s||c!==u){if(C=s,c=u,H.getReversed())s=-s,u=-u;J.polygonOffset(s,u)}}else $J(J.POLYGON_OFFSET_FILL)}function r0(T){if(T)L0(J.SCISSOR_TEST);else $J(J.SCISSOR_TEST)}function ZJ(T){if(T===void 0)T=J.TEXTURE0+n-1;if(a!==T)J.activeTexture(T),a=T}function y(T,s,u){if(u===void 0)if(a===null)u=J.TEXTURE0+n-1;else u=a;let W0=Q0[u];if(W0===void 0)W0={type:void 0,texture:void 0},Q0[u]=W0;if(W0.type!==T||W0.texture!==s){if(a!==u)J.activeTexture(u),a=u;J.bindTexture(T,s||v0[T]),W0.type=T,W0.texture=s}}function LJ(){let T=Q0[a];if(T!==void 0&&T.type!==void 0)J.bindTexture(T.type,null),T.type=void 0,T.texture=void 0}function c0(){try{J.compressedTexImage2D(...arguments)}catch(T){p0("WebGLState:",T)}}function RJ(){try{J.compressedTexImage3D(...arguments)}catch(T){p0("WebGLState:",T)}}function D0(){try{J.texSubImage2D(...arguments)}catch(T){p0("WebGLState:",T)}}function HJ(){try{J.texSubImage3D(...arguments)}catch(T){p0("WebGLState:",T)}}function b0(){try{J.compressedTexSubImage2D(...arguments)}catch(T){p0("WebGLState:",T)}}function l0(){try{J.compressedTexSubImage3D(...arguments)}catch(T){p0("WebGLState:",T)}}function VJ(){try{J.texStorage2D(...arguments)}catch(T){p0("WebGLState:",T)}}function A(){try{J.texStorage3D(...arguments)}catch(T){p0("WebGLState:",T)}}function M(){try{J.texImage2D(...arguments)}catch(T){p0("WebGLState:",T)}}function h(){try{J.texImage3D(...arguments)}catch(T){p0("WebGLState:",T)}}function J0(T){if(E[T]!==void 0)return E[T];else return J.getParameter(T)}function e(T,s){if(E[T]!==s)J.pixelStorei(T,s),E[T]=s}function Y0(T){if($0.equals(T)===!1)J.scissor(T.x,T.y,T.z,T.w),$0.copy(T)}function E0(T){if(I0.equals(T)===!1)J.viewport(T.x,T.y,T.z,T.w),I0.copy(T)}function l(T,s){let u=U.get(s);if(u===void 0)u=new WeakMap,U.set(s,u);let W0=u.get(T);if(W0===void 0)W0=J.getUniformBlockIndex(s,T.name),J.uniformBlockBinding(s,W0,W0),u.set(T,W0)}function o(T,s,u){let H0=U.get(s).get(T);if(X[H0]!==u)J.bindBufferBase(J.UNIFORM_BUFFER,H0,u),X[H0]=u}function G0(){J.disable(J.BLEND),J.disable(J.CULL_FACE),J.disable(J.DEPTH_TEST),J.disable(J.POLYGON_OFFSET_FILL),J.disable(J.SCISSOR_TEST),J.disable(J.STENCIL_TEST),J.disable(J.SAMPLE_ALPHA_TO_COVERAGE),J.blendEquation(J.FUNC_ADD),J.blendFunc(J.ONE,J.ZERO),J.blendFuncSeparate(J.ONE,J.ZERO,J.ONE,J.ZERO),J.blendColor(0,0,0,0),J.colorMask(!0,!0,!0,!0),J.clearColor(0,0,0,0),J.depthMask(!0),J.depthFunc(J.LESS),H.setReversed(!1),J.clearDepth(1),J.stencilMask(4294967295),J.stencilFunc(J.ALWAYS,0,4294967295),J.stencilOp(J.KEEP,J.KEEP,J.KEEP),J.clearStencil(0),J.cullFace(J.BACK),J.frontFace(J.CCW),J.polygonOffset(0,0),J.activeTexture(J.TEXTURE0),J.bindFramebuffer(J.FRAMEBUFFER,null),J.bindFramebuffer(J.DRAW_FRAMEBUFFER,null),J.bindFramebuffer(J.READ_FRAMEBUFFER,null),J.useProgram(null),J.lineWidth(1),J.scissor(0,0,J.canvas.width,J.canvas.height),J.viewport(0,0,J.canvas.width,J.canvas.height),J.pixelStorei(J.PACK_ALIGNMENT,4),J.pixelStorei(J.UNPACK_ALIGNMENT,4),J.pixelStorei(J.UNPACK_FLIP_Y_WEBGL,!1),J.pixelStorei(J.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),J.pixelStorei(J.UNPACK_COLORSPACE_CONVERSION_WEBGL,J.BROWSER_DEFAULT_WEBGL),J.pixelStorei(J.PACK_ROW_LENGTH,0),J.pixelStorei(J.PACK_SKIP_PIXELS,0),J.pixelStorei(J.PACK_SKIP_ROWS,0),J.pixelStorei(J.UNPACK_ROW_LENGTH,0),J.pixelStorei(J.UNPACK_IMAGE_HEIGHT,0),J.pixelStorei(J.UNPACK_SKIP_PIXELS,0),J.pixelStorei(J.UNPACK_SKIP_ROWS,0),J.pixelStorei(J.UNPACK_SKIP_IMAGES,0),G={},E={},a=null,Q0={},N={},X={},q=new WeakMap,R=[],V=null,F=!1,D=null,I=null,z=null,L=null,_=null,P=null,O=null,B=new g0(0,0,0),w=0,f=!1,S=null,p=null,r=null,C=null,c=null,$0.set(0,0,J.canvas.width,J.canvas.height),I0.set(0,0,J.canvas.width,J.canvas.height),K.reset(),H.reset(),Y.reset()}return{buffers:{color:K,depth:H,stencil:Y},enable:L0,disable:$J,bindFramebuffer:i0,drawBuffers:x0,useProgram:QJ,setBlending:U0,setMaterial:z0,setFlipSided:V0,setCullFace:h0,setLineWidth:S0,setPolygonOffset:a0,setScissorTest:r0,activeTexture:ZJ,bindTexture:y,unbindTexture:LJ,compressedTexImage2D:c0,compressedTexImage3D:RJ,texImage2D:M,texImage3D:h,pixelStorei:e,getParameter:J0,updateUBOMapping:l,uniformBlockBinding:o,texStorage2D:VJ,texStorage3D:A,texSubImage2D:D0,texSubImage3D:HJ,compressedTexSubImage2D:b0,compressedTexSubImage3D:l0,scissor:Y0,viewport:E0,reset:G0}}function bE(J,Q,$,W,Z,K,H){let Y=Q.has("WEBGL_multisampled_render_to_texture")?Q.get("WEBGL_multisampled_render_to_texture"):null,X=typeof navigator==="undefined"?!1:/OculusBrowser/g.test(navigator.userAgent),U=new X0,G=new WeakMap,E=new Set,N,q=new WeakMap,R=new Set,V=new FinalizationRegistry((A)=>R.delete(A)),F=!1;try{F=typeof OffscreenCanvas!=="undefined"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch(A){}function D(A,M){return F?new OffscreenCanvas(A,M):S8("canvas")}function I(A,M,h){let J0=1,e=VJ(A);if(e.width>h||e.height>h)J0=h/Math.max(e.width,e.height);if(J0<1)if(typeof HTMLImageElement!=="undefined"&&A instanceof HTMLImageElement||typeof HTMLCanvasElement!=="undefined"&&A instanceof HTMLCanvasElement||typeof ImageBitmap!=="undefined"&&A instanceof ImageBitmap||typeof VideoFrame!=="undefined"&&A instanceof VideoFrame){let Y0=Math.floor(J0*e.width),E0=Math.floor(J0*e.height);if(N===void 0)N=D(Y0,E0);let l=M?D(Y0,E0):N;return l.width=Y0,l.height=E0,l.getContext("2d").drawImage(A,0,0,Y0,E0),w0("WebGLRenderer: Texture has been resized from ("+e.width+"x"+e.height+") to ("+Y0+"x"+E0+")."),l}else{if("data"in A)w0("WebGLRenderer: Image in DataTexture is too big ("+e.width+"x"+e.height+").");return A}return A}function z(A){return A.generateMipmaps}function L(A){J.generateMipmap(A)}function _(A){if(A.isWebGLCubeRenderTarget)return J.TEXTURE_CUBE_MAP;if(A.isWebGL3DRenderTarget)return J.TEXTURE_3D;if(A.isWebGLArrayRenderTarget||A.isCompressedArrayTexture)return J.TEXTURE_2D_ARRAY;return J.TEXTURE_2D}function P(A,M,h,J0,e,Y0=!1){if(A!==null){if(J[A]!==void 0)return J[A];w0("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+A+"'")}let E0;if(J0){if(E0=Q.get("EXT_texture_norm16"),!E0)w0("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension")}let l=M;if(M===J.RED){if(h===J.FLOAT)l=J.R32F;if(h===J.HALF_FLOAT)l=J.R16F;if(h===J.UNSIGNED_BYTE)l=J.R8;if(h===J.UNSIGNED_SHORT&&E0)l=E0.R16_EXT;if(h===J.SHORT&&E0)l=E0.R16_SNORM_EXT}if(M===J.RED_INTEGER){if(h===J.UNSIGNED_BYTE)l=J.R8UI;if(h===J.UNSIGNED_SHORT)l=J.R16UI;if(h===J.UNSIGNED_INT)l=J.R32UI;if(h===J.BYTE)l=J.R8I;if(h===J.SHORT)l=J.R16I;if(h===J.INT)l=J.R32I}if(M===J.RG){if(h===J.FLOAT)l=J.RG32F;if(h===J.HALF_FLOAT)l=J.RG16F;if(h===J.UNSIGNED_BYTE)l=J.RG8;if(h===J.UNSIGNED_SHORT&&E0)l=E0.RG16_EXT;if(h===J.SHORT&&E0)l=E0.RG16_SNORM_EXT}if(M===J.RG_INTEGER){if(h===J.UNSIGNED_BYTE)l=J.RG8UI;if(h===J.UNSIGNED_SHORT)l=J.RG16UI;if(h===J.UNSIGNED_INT)l=J.RG32UI;if(h===J.BYTE)l=J.RG8I;if(h===J.SHORT)l=J.RG16I;if(h===J.INT)l=J.RG32I}if(M===J.RGB_INTEGER){if(h===J.UNSIGNED_BYTE)l=J.RGB8UI;if(h===J.UNSIGNED_SHORT)l=J.RGB16UI;if(h===J.UNSIGNED_INT)l=J.RGB32UI;if(h===J.BYTE)l=J.RGB8I;if(h===J.SHORT)l=J.RGB16I;if(h===J.INT)l=J.RGB32I}if(M===J.RGBA_INTEGER){if(h===J.UNSIGNED_BYTE)l=J.RGBA8UI;if(h===J.UNSIGNED_SHORT)l=J.RGBA16UI;if(h===J.UNSIGNED_INT)l=J.RGBA32UI;if(h===J.BYTE)l=J.RGBA8I;if(h===J.SHORT)l=J.RGBA16I;if(h===J.INT)l=J.RGBA32I}if(M===J.RGB){if(h===J.UNSIGNED_SHORT&&E0)l=E0.RGB16_EXT;if(h===J.SHORT&&E0)l=E0.RGB16_SNORM_EXT;if(h===J.UNSIGNED_INT_5_9_9_9_REV)l=J.RGB9_E5;if(h===J.UNSIGNED_INT_10F_11F_11F_REV)l=J.R11F_G11F_B10F}if(M===J.RGBA){let o=Y0?L$:t0.getTransfer(e);if(h===J.FLOAT)l=J.RGBA32F;if(h===J.HALF_FLOAT)l=J.RGBA16F;if(h===J.UNSIGNED_BYTE)l=o===EJ?J.SRGB8_ALPHA8:J.RGBA8;if(h===J.UNSIGNED_SHORT&&E0)l=E0.RGBA16_EXT;if(h===J.SHORT&&E0)l=E0.RGBA16_SNORM_EXT;if(h===J.UNSIGNED_SHORT_4_4_4_4)l=J.RGBA4;if(h===J.UNSIGNED_SHORT_5_5_5_1)l=J.RGB5_A1}if(l===J.R16F||l===J.R32F||l===J.RG16F||l===J.RG32F||l===J.RGBA16F||l===J.RGBA32F)Q.get("EXT_color_buffer_float");return l}function O(A,M){let h;if(A){if(M===null||M===m9||M===H8)h=J.DEPTH24_STENCIL8;else if(M===_9)h=J.DEPTH32F_STENCIL8;else if(M===G7)h=J.DEPTH24_STENCIL8,w0("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")}else if(M===null||M===m9||M===H8)h=J.DEPTH_COMPONENT24;else if(M===_9)h=J.DEPTH_COMPONENT32F;else if(M===G7)h=J.DEPTH_COMPONENT16;return h}function B(A,M){if(z(A)===!0||A.isFramebufferTexture&&A.minFilter!==g9&&A.minFilter!==rJ)return Math.log2(Math.max(M.width,M.height))+1;else if(A.mipmaps.length>0)return A.mipmaps.length;else if(A.isCompressedTexture&&Array.isArray(A.image))return M.mipmaps.length;else return 1}function w(A){let M=new WeakRef(A);W.get(A).__ref=M,R.add(M),V.register(A,M,M)}function f(A){let M=W.get(A).__ref;if(M===void 0)return;R.delete(M),V.unregister(M)}function S(A){r(A.target)}function p(A){C(A.target)}function r(A){if(A.removeEventListener("dispose",S),f(A),n(A),A.isVideoTexture)G.delete(A);if(A.isHTMLTexture)E.delete(A)}function C(A){A.removeEventListener("dispose",p),f(A),Z0(A)}function c(){for(let A of R){let M=A.deref();if(M===void 0)continue;if(M.isRenderTarget===!0)C(M);else r(M)}R.clear(),E.clear()}function n(A){let M=W.get(A);if(M.__webglInit===void 0)return;let h=A.source,J0=q.get(h);if(J0){let e=J0[M.__cacheKey];if(e.usedTimes--,e.usedTimes===0)x(A);if(Object.keys(J0).length===0)q.delete(h)}W.remove(A)}function x(A){let M=W.get(A);J.deleteTexture(M.__webglTexture);let h=A.source,J0=q.get(h);delete J0[M.__cacheKey],H.memory.textures--}function Z0(A){let M=W.get(A);if(M.__depthDisposeCallback)M.__depthDisposeCallback();let h=A.depthTexture;if(h&&h.renderTarget===A)r(h);if(A.isWebGLCubeRenderTarget)for(let e=0;e<6;e++){if(Array.isArray(M.__webglFramebuffer[e]))for(let Y0=0;Y0<M.__webglFramebuffer[e].length;Y0++)J.deleteFramebuffer(M.__webglFramebuffer[e][Y0]);else J.deleteFramebuffer(M.__webglFramebuffer[e]);if(M.__webglDepthbuffer)J.deleteRenderbuffer(M.__webglDepthbuffer[e])}else{if(Array.isArray(M.__webglFramebuffer))for(let e=0;e<M.__webglFramebuffer.length;e++)J.deleteFramebuffer(M.__webglFramebuffer[e]);else J.deleteFramebuffer(M.__webglFramebuffer);if(M.__webglDepthbuffer)J.deleteRenderbuffer(M.__webglDepthbuffer);if(M.__webglMultisampledFramebuffer)J.deleteFramebuffer(M.__webglMultisampledFramebuffer);if(M.__webglColorRenderbuffer){for(let e=0;e<M.__webglColorRenderbuffer.length;e++)if(M.__webglColorRenderbuffer[e])J.deleteRenderbuffer(M.__webglColorRenderbuffer[e])}if(M.__webglDepthRenderbuffer)J.deleteRenderbuffer(M.__webglDepthRenderbuffer)}let J0=A.textures;for(let e=0,Y0=J0.length;e<Y0;e++){let E0=W.get(J0[e]);if(E0.__webglTexture)J.deleteTexture(E0.__webglTexture),H.memory.textures--;W.remove(J0[e])}W.remove(A)}let d=0;function a(){d=0}function Q0(){return d}function B0(A){d=A}function i(){let A=d;if(A>=Z.maxTextures)w0("WebGLTextures: Trying to use "+(A+1)+" texture units while this GPU supports only "+Z.maxTextures);return d+=1,A}function $0(A){let M=[];return M.push(A.wrapS),M.push(A.wrapT),M.push(A.wrapR||0),M.push(A.magFilter),M.push(A.minFilter),M.push(A.anisotropy),M.push(A.internalFormat),M.push(A.format),M.push(A.type),M.push(A.generateMipmaps),M.push(A.mipmapsAutoUpdate),M.push(A.premultiplyAlpha),M.push(A.flipY),M.push(A.unpackAlignment),M.push(A.colorSpace),M.join()}function I0(A,M){let h=W.get(A);if(A.isVideoTexture)b0(A);if(A.isRenderTargetTexture===!1&&A.isExternalTexture!==!0&&A.version>0&&h.__version!==A.version){let J0=A.image;if(J0===null)w0("WebGLRenderer: Texture marked for update but no image data found.");else if(J0.complete===!1)w0("WebGLRenderer: Texture marked for update but image is incomplete");else{z0(h,A,M);return}}else if(A.isExternalTexture)h.__webglTexture=A.sourceTexture?A.sourceTexture:null;$.bindTexture(J.TEXTURE_2D,h.__webglTexture,J.TEXTURE0+M)}function y0(A,M){let h=W.get(A);if(A.isRenderTargetTexture===!1&&A.version>0&&h.__version!==A.version){z0(h,A,M);return}else if(A.isExternalTexture)h.__webglTexture=A.sourceTexture?A.sourceTexture:null;$.bindTexture(J.TEXTURE_2D_ARRAY,h.__webglTexture,J.TEXTURE0+M)}function v0(A,M){let h=W.get(A);if(A.isRenderTargetTexture===!1&&A.version>0&&h.__version!==A.version){z0(h,A,M);return}$.bindTexture(J.TEXTURE_3D,h.__webglTexture,J.TEXTURE0+M)}function L0(A,M){let h=W.get(A);if(A.version>0&&h.__version!==A.version){V0(h,A,M);return}$.bindTexture(J.TEXTURE_CUBE_MAP,h.__webglTexture,J.TEXTURE0+M)}let $J={[GK]:J.REPEAT,[U6]:J.CLAMP_TO_EDGE,[NK]:J.MIRRORED_REPEAT},i0={[g9]:J.NEAREST,[EK]:J.NEAREST_MIPMAP_NEAREST,[U7]:J.NEAREST_MIPMAP_LINEAR,[rJ]:J.LINEAR,[G6]:J.LINEAR_MIPMAP_NEAREST,[p9]:J.LINEAR_MIPMAP_LINEAR},x0={[BK]:J.NEVER,[z$]:J.ALWAYS,[zK]:J.LESS,[V$]:J.LEQUAL,[IK]:J.EQUAL,[B$]:J.GEQUAL,[AK]:J.GREATER,[_K]:J.NOTEQUAL};function QJ(A,M){if(M.type===_9&&Q.has("OES_texture_float_linear")===!1&&(M.magFilter===rJ||M.magFilter===G6||M.magFilter===U7||M.magFilter===p9||M.minFilter===rJ||M.minFilter===G6||M.minFilter===U7||M.minFilter===p9))w0("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device.");if(J.texParameteri(A,J.TEXTURE_WRAP_S,$J[M.wrapS]),J.texParameteri(A,J.TEXTURE_WRAP_T,$J[M.wrapT]),A===J.TEXTURE_3D||A===J.TEXTURE_2D_ARRAY)J.texParameteri(A,J.TEXTURE_WRAP_R,$J[M.wrapR]);if(J.texParameteri(A,J.TEXTURE_MAG_FILTER,i0[M.magFilter]),J.texParameteri(A,J.TEXTURE_MIN_FILTER,i0[M.minFilter]),M.compareFunction)J.texParameteri(A,J.TEXTURE_COMPARE_MODE,J.COMPARE_REF_TO_TEXTURE),J.texParameteri(A,J.TEXTURE_COMPARE_FUNC,x0[M.compareFunction]);if(Q.has("EXT_texture_filter_anisotropic")===!0){if(M.magFilter===g9)return;if(M.minFilter!==U7&&M.minFilter!==p9)return;if(M.type===_9&&Q.has("OES_texture_float_linear")===!1)return;if(M.anisotropy>1||W.get(M).__currentAnisotropy){let h=Q.get("EXT_texture_filter_anisotropic");J.texParameterf(A,h.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(M.anisotropy,Z.getMaxAnisotropy())),W.get(M).__currentAnisotropy=M.anisotropy}}}function t(A,M){let h=!1;if(A.__webglInit===void 0)A.__webglInit=!0,M.addEventListener("dispose",S),w(M);let J0=M.source,e=q.get(J0);if(e===void 0)e={},q.set(J0,e);let Y0=$0(M);if(Y0!==A.__cacheKey){if(e[Y0]===void 0)e[Y0]={texture:J.createTexture(),usedTimes:0},H.memory.textures++,h=!0;e[Y0].usedTimes++;let E0=e[A.__cacheKey];if(E0!==void 0){if(e[A.__cacheKey].usedTimes--,E0.usedTimes===0)x(M)}A.__cacheKey=Y0,A.__webglTexture=e[Y0].texture}return h}function K0(A,M,h){return Math.floor(Math.floor(A/h)/M)}function U0(A,M,h,J0){let Y0=A.updateRanges;if(Y0.length===0)$.texSubImage2D(J.TEXTURE_2D,0,0,0,M.width,M.height,h,J0,M.data);else{Y0.sort((T,s)=>T.start-s.start);let E0=0;for(let T=1;T<Y0.length;T++){let s=Y0[E0],u=Y0[T],W0=s.start+s.count,H0=K0(u.start,M.width,4),F0=K0(s.start,M.width,4);if(u.start<=W0+1&&H0===F0&&K0(u.start+u.count-1,M.width,4)===H0)s.count=Math.max(s.count,u.start+u.count-s.start);else++E0,Y0[E0]=u}Y0.length=E0+1;let l=$.getParameter(J.UNPACK_ROW_LENGTH),o=$.getParameter(J.UNPACK_SKIP_PIXELS),G0=$.getParameter(J.UNPACK_SKIP_ROWS);$.pixelStorei(J.UNPACK_ROW_LENGTH,M.width);for(let T=0,s=Y0.length;T<s;T++){let u=Y0[T],W0=Math.floor(u.start/4),H0=Math.ceil(u.count/4),F0=W0%M.width,j0=Math.floor(W0/M.width),T0=H0,R0=1;$.pixelStorei(J.UNPACK_SKIP_PIXELS,F0),$.pixelStorei(J.UNPACK_SKIP_ROWS,j0),$.texSubImage2D(J.TEXTURE_2D,0,F0,j0,T0,1,h,J0,M.data)}A.clearUpdateRanges(),$.pixelStorei(J.UNPACK_ROW_LENGTH,l),$.pixelStorei(J.UNPACK_SKIP_PIXELS,o),$.pixelStorei(J.UNPACK_SKIP_ROWS,G0)}}function z0(A,M,h){let J0=J.TEXTURE_2D;if(M.isDataArrayTexture||M.isCompressedArrayTexture)J0=J.TEXTURE_2D_ARRAY;if(M.isData3DTexture)J0=J.TEXTURE_3D;let e=t(A,M),Y0=M.source;$.bindTexture(J0,A.__webglTexture,J.TEXTURE0+h);let E0=W.get(Y0);if(Y0.version!==E0.__version||e===!0){if($.activeTexture(J.TEXTURE0+h),(typeof ImageBitmap!=="undefined"&&M.image instanceof ImageBitmap)===!1){let R0=t0.getPrimaries(t0.workingColorSpace),f0=M.colorSpace===X8?null:t0.getPrimaries(M.colorSpace),n0=M.colorSpace===X8||R0===f0?J.NONE:J.BROWSER_DEFAULT_WEBGL;$.pixelStorei(J.UNPACK_FLIP_Y_WEBGL,M.flipY),$.pixelStorei(J.UNPACK_PREMULTIPLY_ALPHA_WEBGL,M.premultiplyAlpha),$.pixelStorei(J.UNPACK_COLORSPACE_CONVERSION_WEBGL,n0)}$.pixelStorei(J.UNPACK_ALIGNMENT,M.unpackAlignment);let o=I(M.image,!1,Z.maxTextureSize);o=l0(M,o);let G0=K.convert(M.format,M.colorSpace),T=K.convert(M.type),s=P(M.internalFormat,G0,T,M.normalized,M.colorSpace,M.isVideoTexture);QJ(J0,M);let u,W0=M.mipmaps,H0=M.isVideoTexture!==!0,F0=E0.__version===void 0||e===!0,j0=Y0.dataReady,T0=B(M,o);if(M.isDepthTexture){if(s=O(M.format===l9,M.type),F0)if(H0)$.texStorage2D(J.TEXTURE_2D,1,s,o.width,o.height);else $.texImage2D(J.TEXTURE_2D,0,s,o.width,o.height,0,G0,T,null)}else if(M.isDataTexture)if(W0.length>0){if(H0&&F0)$.texStorage2D(J.TEXTURE_2D,T0,s,W0[0].width,W0[0].height);for(let R0=0,f0=W0.length;R0<f0;R0++)if(u=W0[R0],H0){if(j0)$.texSubImage2D(J.TEXTURE_2D,R0,0,0,u.width,u.height,G0,T,u.data)}else $.texImage2D(J.TEXTURE_2D,R0,s,u.width,u.height,0,G0,T,u.data);M.generateMipmaps=!1}else if(H0){if(F0)$.texStorage2D(J.TEXTURE_2D,T0,s,o.width,o.height);if(j0)U0(M,o,G0,T)}else $.texImage2D(J.TEXTURE_2D,0,s,o.width,o.height,0,G0,T,o.data);else if(M.isCompressedTexture)if(M.isCompressedArrayTexture){if(H0&&F0)$.texStorage3D(J.TEXTURE_2D_ARRAY,T0,s,W0[0].width,W0[0].height,o.depth);for(let R0=0,f0=W0.length;R0<f0;R0++)if(u=W0[R0],M.format!==P9)if(G0!==null)if(H0){if(j0)if(M.layerUpdates.size>0){let n0=RW(u.width,u.height,M.format,M.type);for(let M0 of M.layerUpdates){let XJ=u.data.subarray(M0*n0/u.data.BYTES_PER_ELEMENT,(M0+1)*n0/u.data.BYTES_PER_ELEMENT);$.compressedTexSubImage3D(J.TEXTURE_2D_ARRAY,R0,0,0,M0,u.width,u.height,1,G0,XJ)}}else $.compressedTexSubImage3D(J.TEXTURE_2D_ARRAY,R0,0,0,0,u.width,u.height,o.depth,G0,u.data)}else $.compressedTexImage3D(J.TEXTURE_2D_ARRAY,R0,s,u.width,u.height,o.depth,0,u.data,0,0);else w0("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else if(H0){if(j0)$.texSubImage3D(J.TEXTURE_2D_ARRAY,R0,0,0,0,u.width,u.height,o.depth,G0,T,u.data)}else $.texImage3D(J.TEXTURE_2D_ARRAY,R0,s,u.width,u.height,o.depth,0,G0,T,u.data);if(M.layerUpdates.size>0)M.clearLayerUpdates()}else{if(H0&&F0)$.texStorage2D(J.TEXTURE_2D,T0,s,W0[0].width,W0[0].height);for(let R0=0,f0=W0.length;R0<f0;R0++)if(u=W0[R0],M.format!==P9)if(G0!==null)if(H0){if(j0)$.compressedTexSubImage2D(J.TEXTURE_2D,R0,0,0,u.width,u.height,G0,u.data)}else $.compressedTexImage2D(J.TEXTURE_2D,R0,s,u.width,u.height,0,u.data);else w0("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else if(H0){if(j0)$.texSubImage2D(J.TEXTURE_2D,R0,0,0,u.width,u.height,G0,T,u.data)}else $.texImage2D(J.TEXTURE_2D,R0,s,u.width,u.height,0,G0,T,u.data)}else if(M.isDataArrayTexture)if(H0){if(F0)$.texStorage3D(J.TEXTURE_2D_ARRAY,T0,s,o.width,o.height,o.depth);if(j0)if(M.layerUpdates.size>0){let R0=RW(o.width,o.height,M.format,M.type);for(let f0 of M.layerUpdates){let n0=o.data.subarray(f0*R0/o.data.BYTES_PER_ELEMENT,(f0+1)*R0/o.data.BYTES_PER_ELEMENT);$.texSubImage3D(J.TEXTURE_2D_ARRAY,0,0,0,f0,o.width,o.height,1,G0,T,n0)}M.clearLayerUpdates()}else $.texSubImage3D(J.TEXTURE_2D_ARRAY,0,0,0,0,o.width,o.height,o.depth,G0,T,o.data)}else $.texImage3D(J.TEXTURE_2D_ARRAY,0,s,o.width,o.height,o.depth,0,G0,T,o.data);else if(M.isData3DTexture)if(H0){if(F0)$.texStorage3D(J.TEXTURE_3D,T0,s,o.width,o.height,o.depth);if(j0)$.texSubImage3D(J.TEXTURE_3D,0,0,0,0,o.width,o.height,o.depth,G0,T,o.data)}else $.texImage3D(J.TEXTURE_3D,0,s,o.width,o.height,o.depth,0,G0,T,o.data);else if(M.isFramebufferTexture){if(F0)if(H0)$.texStorage2D(J.TEXTURE_2D,T0,s,o.width,o.height);else{let{width:R0,height:f0}=o;for(let n0=0;n0<T0;n0++)$.texImage2D(J.TEXTURE_2D,n0,s,R0,f0,0,G0,T,null),R0>>=1,f0>>=1}}else if(M.isHTMLTexture){if("texElementImage2D"in J){let R0=J.canvas;if(!R0.hasAttribute("layoutsubtree"))R0.setAttribute("layoutsubtree","true");if(o.parentNode!==R0){R0.appendChild(o),E.add(M),R0.onpaint=(f0)=>{let n0=f0.changedElements;for(let M0 of E)if(n0.includes(M0.image))M0.needsUpdate=!0},R0.requestPaint();return}if(J.texElementImage2D.length===3)J.texElementImage2D(J.TEXTURE_2D,J.RGBA8,o);else{let{RGBA:n0,RGBA:M0,UNSIGNED_BYTE:XJ}=J;J.texElementImage2D(J.TEXTURE_2D,0,n0,M0,XJ,o)}J.texParameteri(J.TEXTURE_2D,J.TEXTURE_MIN_FILTER,J.LINEAR),J.texParameteri(J.TEXTURE_2D,J.TEXTURE_WRAP_S,J.CLAMP_TO_EDGE),J.texParameteri(J.TEXTURE_2D,J.TEXTURE_WRAP_T,J.CLAMP_TO_EDGE)}}else if(W0.length>0){if(H0&&F0){let R0=VJ(W0[0]);$.texStorage2D(J.TEXTURE_2D,T0,s,R0.width,R0.height)}for(let R0=0,f0=W0.length;R0<f0;R0++)if(u=W0[R0],H0){if(j0)$.texSubImage2D(J.TEXTURE_2D,R0,0,0,G0,T,u)}else $.texImage2D(J.TEXTURE_2D,R0,s,G0,T,u);M.generateMipmaps=!1}else if(H0){if(F0){let R0=VJ(o);$.texStorage2D(J.TEXTURE_2D,T0,s,R0.width,R0.height)}if(j0)$.texSubImage2D(J.TEXTURE_2D,0,0,0,G0,T,o)}else $.texImage2D(J.TEXTURE_2D,0,s,G0,T,o);if(z(M)&&M.mipmapsAutoUpdate===!0)L(J0);if(E0.__version=Y0.version,M.onUpdate)M.onUpdate(M)}A.__version=M.version}function V0(A,M,h){if(M.image.length!==6)return;let J0=t(A,M),e=M.source;$.bindTexture(J.TEXTURE_CUBE_MAP,A.__webglTexture,J.TEXTURE0+h);let Y0=W.get(e);if(e.version!==Y0.__version||J0===!0){$.activeTexture(J.TEXTURE0+h);let E0=t0.getPrimaries(t0.workingColorSpace),l=M.colorSpace===X8?null:t0.getPrimaries(M.colorSpace),o=M.colorSpace===X8||E0===l?J.NONE:J.BROWSER_DEFAULT_WEBGL;$.pixelStorei(J.UNPACK_FLIP_Y_WEBGL,M.flipY),$.pixelStorei(J.UNPACK_PREMULTIPLY_ALPHA_WEBGL,M.premultiplyAlpha),$.pixelStorei(J.UNPACK_ALIGNMENT,M.unpackAlignment),$.pixelStorei(J.UNPACK_COLORSPACE_CONVERSION_WEBGL,o);let G0=M.isCompressedTexture||M.image[0].isCompressedTexture,T=M.image[0]&&M.image[0].isDataTexture,s=[];for(let M0=0;M0<6;M0++){if(!G0&&!T)s[M0]=I(M.image[M0],!0,Z.maxCubemapSize);else s[M0]=T?M.image[M0].image:M.image[M0];s[M0]=l0(M,s[M0])}let u=s[0],W0=K.convert(M.format,M.colorSpace),H0=K.convert(M.type),F0=P(M.internalFormat,W0,H0,M.normalized,M.colorSpace),j0=M.isVideoTexture!==!0,T0=Y0.__version===void 0||J0===!0,R0=e.dataReady,f0=B(M,u);QJ(J.TEXTURE_CUBE_MAP,M);let n0;if(M.isDepthTexture){if(F0=O(M.format===l9,M.type),T0)if(j0)$.texStorage2D(J.TEXTURE_CUBE_MAP,1,F0,u.width,u.height);else for(let M0=0;M0<6;M0++)$.texImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+M0,0,F0,u.width,u.height,0,W0,H0,null)}else if(G0){if(j0&&T0)$.texStorage2D(J.TEXTURE_CUBE_MAP,f0,F0,u.width,u.height);for(let M0=0;M0<6;M0++){n0=s[M0].mipmaps;for(let XJ=0;XJ<n0.length;XJ++){let _J=n0[XJ];if(M.format!==P9)if(W0!==null)if(j0){if(R0)$.compressedTexSubImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+M0,XJ,0,0,_J.width,_J.height,W0,_J.data)}else $.compressedTexImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+M0,XJ,F0,_J.width,_J.height,0,_J.data);else w0("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()");else if(j0){if(R0)$.texSubImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+M0,XJ,0,0,_J.width,_J.height,W0,H0,_J.data)}else $.texImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+M0,XJ,F0,_J.width,_J.height,0,W0,H0,_J.data)}}}else{if(n0=M.mipmaps,j0&&T0){if(n0.length>0)f0++;let M0=VJ(s[0]);$.texStorage2D(J.TEXTURE_CUBE_MAP,f0,F0,M0.width,M0.height)}for(let M0=0;M0<6;M0++)if(T){if(j0){if(R0)$.texSubImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+M0,0,0,0,s[M0].width,s[M0].height,W0,H0,s[M0].data)}else $.texImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+M0,0,F0,s[M0].width,s[M0].height,0,W0,H0,s[M0].data);for(let XJ=0;XJ<n0.length;XJ++){let R9=n0[XJ].image[M0].image;if(j0){if(R0)$.texSubImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+M0,XJ+1,0,0,R9.width,R9.height,W0,H0,R9.data)}else $.texImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+M0,XJ+1,F0,R9.width,R9.height,0,W0,H0,R9.data)}}else{if(j0){if(R0)$.texSubImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+M0,0,0,0,W0,H0,s[M0])}else $.texImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+M0,0,F0,W0,H0,s[M0]);for(let XJ=0;XJ<n0.length;XJ++){let _J=n0[XJ];if(j0){if(R0)$.texSubImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+M0,XJ+1,0,0,W0,H0,_J.image[M0])}else $.texImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+M0,XJ+1,F0,W0,H0,_J.image[M0])}}}if(z(M)&&M.mipmapsAutoUpdate===!0)L(J.TEXTURE_CUBE_MAP);if(Y0.__version=e.version,M.onUpdate)M.onUpdate(M)}A.__version=M.version}function h0(A,M,h,J0,e,Y0){let E0=K.convert(h.format,h.colorSpace),l=K.convert(h.type),o=P(h.internalFormat,E0,l,h.normalized,h.colorSpace),G0=W.get(M),T=W.get(h);if(T.__renderTarget=M,!G0.__hasExternalTextures){let s=Math.max(1,M.width>>Y0),u=Math.max(1,M.height>>Y0);if(e===J.TEXTURE_3D||e===J.TEXTURE_2D_ARRAY)$.texImage3D(e,Y0,o,s,u,M.depth,0,E0,l,null);else $.texImage2D(e,Y0,o,s,u,0,E0,l,null)}if($.bindFramebuffer(J.FRAMEBUFFER,A),HJ(M))Y.framebufferTexture2DMultisampleEXT(J.FRAMEBUFFER,J0,e,T.__webglTexture,0,D0(M));else if(e===J.TEXTURE_2D||e>=J.TEXTURE_CUBE_MAP_POSITIVE_X&&e<=J.TEXTURE_CUBE_MAP_NEGATIVE_Z)J.framebufferTexture2D(J.FRAMEBUFFER,J0,e,T.__webglTexture,Y0);$.bindFramebuffer(J.FRAMEBUFFER,null)}function S0(A,M,h){if(J.bindRenderbuffer(J.RENDERBUFFER,A),M.depthBuffer){let J0=M.depthTexture,e=J0&&J0.isDepthTexture?J0.type:null,Y0=O(M.stencilBuffer,e),E0=M.stencilBuffer?J.DEPTH_STENCIL_ATTACHMENT:J.DEPTH_ATTACHMENT;if(HJ(M))Y.renderbufferStorageMultisampleEXT(J.RENDERBUFFER,D0(M),Y0,M.width,M.height);else if(h)J.renderbufferStorageMultisample(J.RENDERBUFFER,D0(M),Y0,M.width,M.height);else J.renderbufferStorage(J.RENDERBUFFER,Y0,M.width,M.height);J.framebufferRenderbuffer(J.FRAMEBUFFER,E0,J.RENDERBUFFER,A)}else{let J0=M.textures;for(let e=0;e<J0.length;e++){let Y0=J0[e],E0=K.convert(Y0.format,Y0.colorSpace),l=K.convert(Y0.type),o=P(Y0.internalFormat,E0,l,Y0.normalized,Y0.colorSpace);if(HJ(M))Y.renderbufferStorageMultisampleEXT(J.RENDERBUFFER,D0(M),o,M.width,M.height);else if(h)J.renderbufferStorageMultisample(J.RENDERBUFFER,D0(M),o,M.width,M.height);else J.renderbufferStorage(J.RENDERBUFFER,o,M.width,M.height)}}J.bindRenderbuffer(J.RENDERBUFFER,null)}function a0(A,M,h){let J0=M.isWebGLCubeRenderTarget===!0;if($.bindFramebuffer(J.FRAMEBUFFER,A),!(M.depthTexture&&M.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let e=W.get(M.depthTexture);e.__renderTarget=M;let Y0=J0?M.depthTexture.image[0]:M.depthTexture.image;if(!e.__webglTexture||Y0.width!==M.width||Y0.height!==M.height)Y0.width=M.width,Y0.height=M.height,M.depthTexture.needsUpdate=!0;if(J0)L0(M.depthTexture,0);else I0(M.depthTexture,0);let E0=e.__webglTexture,l=D0(M),o=J0?J.TEXTURE_CUBE_MAP_POSITIVE_X+h:J.TEXTURE_2D,G0=M.depthTexture.format===l9?J.DEPTH_STENCIL_ATTACHMENT:J.DEPTH_ATTACHMENT;if(M.depthTexture.format===x8)if(HJ(M))Y.framebufferTexture2DMultisampleEXT(J.FRAMEBUFFER,G0,o,E0,0,l);else J.framebufferTexture2D(J.FRAMEBUFFER,G0,o,E0,0);else if(M.depthTexture.format===l9)if(HJ(M))Y.framebufferTexture2DMultisampleEXT(J.FRAMEBUFFER,G0,o,E0,0,l);else J.framebufferTexture2D(J.FRAMEBUFFER,G0,o,E0,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function r0(A){let M=W.get(A),h=A.isWebGLCubeRenderTarget===!0;if(M.__boundDepthTexture!==A.depthTexture){let J0=A.depthTexture;if(M.__depthDisposeCallback)M.__depthDisposeCallback();if(J0){let e=()=>{delete M.__boundDepthTexture,delete M.__depthDisposeCallback,J0.removeEventListener("dispose",e)};J0.addEventListener("dispose",e),M.__depthDisposeCallback=e}M.__boundDepthTexture=J0}if(A.depthTexture&&!M.__autoAllocateDepthBuffer)if(h)for(let J0=0;J0<6;J0++)a0(M.__webglFramebuffer[J0],A,J0);else if(A.texture.mipmaps.length>0)a0(M.__webglFramebuffer[0],A,0);else a0(M.__webglFramebuffer,A,0);else if(h){M.__webglDepthbuffer=[];for(let J0=0;J0<6;J0++)if($.bindFramebuffer(J.FRAMEBUFFER,M.__webglFramebuffer[J0]),M.__webglDepthbuffer[J0]===void 0)M.__webglDepthbuffer[J0]=J.createRenderbuffer(),S0(M.__webglDepthbuffer[J0],A,!1);else{let e=A.stencilBuffer?J.DEPTH_STENCIL_ATTACHMENT:J.DEPTH_ATTACHMENT,Y0=M.__webglDepthbuffer[J0];J.bindRenderbuffer(J.RENDERBUFFER,Y0),J.framebufferRenderbuffer(J.FRAMEBUFFER,e,J.RENDERBUFFER,Y0)}}else{if(A.texture.mipmaps.length>0)$.bindFramebuffer(J.FRAMEBUFFER,M.__webglFramebuffer[0]);else $.bindFramebuffer(J.FRAMEBUFFER,M.__webglFramebuffer);if(M.__webglDepthbuffer===void 0)M.__webglDepthbuffer=J.createRenderbuffer(),S0(M.__webglDepthbuffer,A,!1);else{let e=A.stencilBuffer?J.DEPTH_STENCIL_ATTACHMENT:J.DEPTH_ATTACHMENT,Y0=M.__webglDepthbuffer;J.bindRenderbuffer(J.RENDERBUFFER,Y0),J.framebufferRenderbuffer(J.FRAMEBUFFER,e,J.RENDERBUFFER,Y0)}}$.bindFramebuffer(J.FRAMEBUFFER,null)}function ZJ(A,M,h){let J0=W.get(A);if(M!==void 0)h0(J0.__webglFramebuffer,A,A.texture,J.COLOR_ATTACHMENT0,J.TEXTURE_2D,0);if(h!==void 0)r0(A)}function y(A){let M=A.texture,h=W.get(A),J0=W.get(M);A.addEventListener("dispose",p),w(A);let e=A.textures,Y0=A.isWebGLCubeRenderTarget===!0,E0=e.length>1;if(!E0){if(J0.__webglTexture===void 0)J0.__webglTexture=J.createTexture();J0.__version=M.version,H.memory.textures++}if(Y0){h.__webglFramebuffer=[];for(let l=0;l<6;l++)if(M.mipmaps.length>0){h.__webglFramebuffer[l]=[];for(let o=0;o<M.mipmaps.length;o++)h.__webglFramebuffer[l][o]=J.createFramebuffer()}else h.__webglFramebuffer[l]=J.createFramebuffer()}else{if(M.mipmaps.length>0){h.__webglFramebuffer=[];for(let l=0;l<M.mipmaps.length;l++)h.__webglFramebuffer[l]=J.createFramebuffer()}else h.__webglFramebuffer=J.createFramebuffer();if(E0)for(let l=0,o=e.length;l<o;l++){let G0=W.get(e[l]);if(G0.__webglTexture===void 0)G0.__webglTexture=J.createTexture(),H.memory.textures++}if(A.samples>0&&HJ(A)===!1){h.__webglMultisampledFramebuffer=J.createFramebuffer(),h.__webglColorRenderbuffer=[],$.bindFramebuffer(J.FRAMEBUFFER,h.__webglMultisampledFramebuffer);for(let l=0;l<e.length;l++){let o=e[l];h.__webglColorRenderbuffer[l]=J.createRenderbuffer(),J.bindRenderbuffer(J.RENDERBUFFER,h.__webglColorRenderbuffer[l]);let G0=K.convert(o.format,o.colorSpace),T=K.convert(o.type),s=P(o.internalFormat,G0,T,o.normalized,o.colorSpace,A.isXRRenderTarget===!0),u=D0(A);J.renderbufferStorageMultisample(J.RENDERBUFFER,u,s,A.width,A.height),J.framebufferRenderbuffer(J.FRAMEBUFFER,J.COLOR_ATTACHMENT0+l,J.RENDERBUFFER,h.__webglColorRenderbuffer[l])}if(J.bindRenderbuffer(J.RENDERBUFFER,null),A.depthBuffer)h.__webglDepthRenderbuffer=J.createRenderbuffer(),S0(h.__webglDepthRenderbuffer,A,!0);$.bindFramebuffer(J.FRAMEBUFFER,null)}}if(Y0){$.bindTexture(J.TEXTURE_CUBE_MAP,J0.__webglTexture),QJ(J.TEXTURE_CUBE_MAP,M);for(let l=0;l<6;l++)if(M.mipmaps.length>0)for(let o=0;o<M.mipmaps.length;o++)h0(h.__webglFramebuffer[l][o],A,M,J.COLOR_ATTACHMENT0,J.TEXTURE_CUBE_MAP_POSITIVE_X+l,o);else h0(h.__webglFramebuffer[l],A,M,J.COLOR_ATTACHMENT0,J.TEXTURE_CUBE_MAP_POSITIVE_X+l,0);if(z(M))L(J.TEXTURE_CUBE_MAP);else if(M.mipmaps.length>0)J.texParameteri(J.TEXTURE_CUBE_MAP,J.TEXTURE_MAX_LEVEL,M.mipmaps.length-1);$.unbindTexture()}else if(E0){for(let l=0,o=e.length;l<o;l++){let G0=e[l],T=W.get(G0),s=J.TEXTURE_2D;if(A.isWebGL3DRenderTarget||A.isWebGLArrayRenderTarget)s=A.isWebGL3DRenderTarget?J.TEXTURE_3D:J.TEXTURE_2D_ARRAY;if($.bindTexture(s,T.__webglTexture),QJ(s,G0),h0(h.__webglFramebuffer,A,G0,J.COLOR_ATTACHMENT0+l,s,0),z(G0))L(s)}$.unbindTexture()}else{let l=J.TEXTURE_2D;if(A.isWebGL3DRenderTarget||A.isWebGLArrayRenderTarget)l=A.isWebGL3DRenderTarget?J.TEXTURE_3D:J.TEXTURE_2D_ARRAY;if($.bindTexture(l,J0.__webglTexture),QJ(l,M),M.mipmaps.length>0)for(let o=0;o<M.mipmaps.length;o++)h0(h.__webglFramebuffer[o],A,M,J.COLOR_ATTACHMENT0,l,o);else h0(h.__webglFramebuffer,A,M,J.COLOR_ATTACHMENT0,l,0);if(z(M))L(l);else if(M.mipmaps.length>0)J.texParameteri(l,J.TEXTURE_MAX_LEVEL,M.mipmaps.length-1);$.unbindTexture()}if(A.depthBuffer)r0(A)}function LJ(A){let M=A.textures;for(let h=0,J0=M.length;h<J0;h++){let e=M[h];if(z(e)&&e.mipmapsAutoUpdate===!0){let Y0=_(A),E0=W.get(e).__webglTexture;$.bindTexture(Y0,E0),L(Y0),$.unbindTexture()}}}let c0=[];function RJ(A){if(A.samples>0){if(HJ(A)===!1){let{textures:M,width:h,height:J0}=A,e=J.COLOR_BUFFER_BIT,Y0=A.stencilBuffer?J.DEPTH_STENCIL_ATTACHMENT:J.DEPTH_ATTACHMENT,E0=W.get(A),l=M.length>1;if(l)for(let G0=0;G0<M.length;G0++)$.bindFramebuffer(J.FRAMEBUFFER,E0.__webglMultisampledFramebuffer),J.framebufferRenderbuffer(J.FRAMEBUFFER,J.COLOR_ATTACHMENT0+G0,J.RENDERBUFFER,null),$.bindFramebuffer(J.FRAMEBUFFER,E0.__webglFramebuffer),J.framebufferTexture2D(J.DRAW_FRAMEBUFFER,J.COLOR_ATTACHMENT0+G0,J.TEXTURE_2D,null,0);if($.bindFramebuffer(J.READ_FRAMEBUFFER,E0.__webglMultisampledFramebuffer),A.texture.mipmaps.length>0)$.bindFramebuffer(J.DRAW_FRAMEBUFFER,E0.__webglFramebuffer[0]);else $.bindFramebuffer(J.DRAW_FRAMEBUFFER,E0.__webglFramebuffer);for(let G0=0;G0<M.length;G0++){if(A.resolveDepthBuffer){if(A.depthBuffer)e|=J.DEPTH_BUFFER_BIT;if(A.stencilBuffer&&A.resolveStencilBuffer)e|=J.STENCIL_BUFFER_BIT}if(l){J.framebufferRenderbuffer(J.READ_FRAMEBUFFER,J.COLOR_ATTACHMENT0,J.RENDERBUFFER,E0.__webglColorRenderbuffer[G0]);let T=W.get(M[G0]).__webglTexture;J.framebufferTexture2D(J.DRAW_FRAMEBUFFER,J.COLOR_ATTACHMENT0,J.TEXTURE_2D,T,0)}if(J.blitFramebuffer(0,0,h,J0,0,0,h,J0,e,J.NEAREST),X===!0){if(c0.length=0,c0.push(J.COLOR_ATTACHMENT0+G0),A.depthBuffer&&A.storeMultisampledDepthBuffer===!1)c0.push(Y0);J.invalidateFramebuffer(J.READ_FRAMEBUFFER,c0)}}if($.bindFramebuffer(J.READ_FRAMEBUFFER,null),$.bindFramebuffer(J.DRAW_FRAMEBUFFER,null),l)for(let G0=0;G0<M.length;G0++){$.bindFramebuffer(J.FRAMEBUFFER,E0.__webglMultisampledFramebuffer),J.framebufferRenderbuffer(J.FRAMEBUFFER,J.COLOR_ATTACHMENT0+G0,J.RENDERBUFFER,E0.__webglColorRenderbuffer[G0]);let T=W.get(M[G0]).__webglTexture;$.bindFramebuffer(J.FRAMEBUFFER,E0.__webglFramebuffer),J.framebufferTexture2D(J.DRAW_FRAMEBUFFER,J.COLOR_ATTACHMENT0+G0,J.TEXTURE_2D,T,0)}$.bindFramebuffer(J.DRAW_FRAMEBUFFER,E0.__webglMultisampledFramebuffer)}else if(A.depthBuffer&&A.storeMultisampledDepthBuffer===!1&&X){let M=A.stencilBuffer?J.DEPTH_STENCIL_ATTACHMENT:J.DEPTH_ATTACHMENT;J.invalidateFramebuffer(J.DRAW_FRAMEBUFFER,[M])}}}function D0(A){return Math.min(Z.maxSamples,A.samples)}function HJ(A){let M=W.get(A);return A.samples>0&&Q.has("WEBGL_multisampled_render_to_texture")===!0&&M.__useRenderToTexture!==!1}function b0(A){let M=H.render.frame;if(G.get(A)!==M)G.set(A,M),A.update()}function l0(A,M){let{colorSpace:h,format:J0,type:e}=A;if(A.isCompressedTexture===!0||A.isVideoTexture===!0)return M;if(h!==k$&&h!==X8)if(t0.getTransfer(h)===EJ){if(J0!==P9||e!==K9)w0("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType.")}else p0("WebGLTextures: Unsupported texture color space:",h);return M}function VJ(A){if(typeof HTMLImageElement!=="undefined"&&A instanceof HTMLImageElement)U.width=A.naturalWidth||A.width,U.height=A.naturalHeight||A.height;else if(typeof VideoFrame!=="undefined"&&A instanceof VideoFrame)U.width=A.displayWidth,U.height=A.displayHeight;else U.width=A.width,U.height=A.height;return U}this.allocateTextureUnit=i,this.resetTextureUnits=a,this.getTextureUnits=Q0,this.setTextureUnits=B0,this.setTexture2D=I0,this.setTexture2DArray=y0,this.setTexture3D=v0,this.setTextureCube=L0,this.rebindTextures=ZJ,this.setupRenderTarget=y,this.updateRenderTargetMipmap=LJ,this.updateMultisampleRenderTarget=RJ,this.setupDepthRenderbuffer=r0,this.setupFrameBufferTexture=h0,this.useMultisampledRTT=HJ,this.dispose=c}function xE(J,Q){function $(W,Z=X8){let K,H=t0.getTransfer(Z);if(W===K9)return J.UNSIGNED_BYTE;if(W===bQ)return J.UNSIGNED_SHORT_4_4_4_4;if(W===xQ)return J.UNSIGNED_SHORT_5_5_5_1;if(W===DK)return J.UNSIGNED_INT_5_9_9_9_REV;if(W===OK)return J.UNSIGNED_INT_10F_11F_11F_REV;if(W===qK)return J.BYTE;if(W===FK)return J.SHORT;if(W===G7)return J.UNSIGNED_SHORT;if(W===hQ)return J.INT;if(W===m9)return J.UNSIGNED_INT;if(W===_9)return J.FLOAT;if(W===q9)return J.HALF_FLOAT;if(W===RK)return J.ALPHA;if(W===MK)return J.RGB;if(W===P9)return J.RGBA;if(W===x8)return J.DEPTH_COMPONENT;if(W===l9)return J.DEPTH_STENCIL;if(W===kK)return J.RED;if(W===gQ)return J.RED_INTEGER;if(W===Y8)return J.RG;if(W===pQ)return J.RG_INTEGER;if(W===mQ)return J.RGBA_INTEGER;if(W===N6||W===E6||W===q6||W===F6)if(H===EJ)if(K=Q.get("WEBGL_compressed_texture_s3tc_srgb"),K!==null){if(W===N6)return K.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(W===E6)return K.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(W===q6)return K.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(W===F6)return K.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(K=Q.get("WEBGL_compressed_texture_s3tc"),K!==null){if(W===N6)return K.COMPRESSED_RGB_S3TC_DXT1_EXT;if(W===E6)return K.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(W===q6)return K.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(W===F6)return K.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(W===lQ||W===dQ||W===uQ||W===cQ)if(K=Q.get("WEBGL_compressed_texture_pvrtc"),K!==null){if(W===lQ)return K.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(W===dQ)return K.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(W===uQ)return K.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(W===cQ)return K.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(W===nQ||W===sQ||W===iQ||W===oQ||W===aQ||W===D6||W===rQ)if(K=Q.get("WEBGL_compressed_texture_etc"),K!==null){if(W===nQ||W===sQ)return H===EJ?K.COMPRESSED_SRGB8_ETC2:K.COMPRESSED_RGB8_ETC2;if(W===iQ)return H===EJ?K.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:K.COMPRESSED_RGBA8_ETC2_EAC;if(W===oQ)return K.COMPRESSED_R11_EAC;if(W===aQ)return K.COMPRESSED_SIGNED_R11_EAC;if(W===D6)return K.COMPRESSED_RG11_EAC;if(W===rQ)return K.COMPRESSED_SIGNED_RG11_EAC}else return null;if(W===tQ||W===eQ||W===J$||W===Q$||W===$$||W===W$||W===Z$||W===K$||W===H$||W===Y$||W===X$||W===U$||W===G$||W===N$)if(K=Q.get("WEBGL_compressed_texture_astc"),K!==null){if(W===tQ)return H===EJ?K.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:K.COMPRESSED_RGBA_ASTC_4x4_KHR;if(W===eQ)return H===EJ?K.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:K.COMPRESSED_RGBA_ASTC_5x4_KHR;if(W===J$)return H===EJ?K.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:K.COMPRESSED_RGBA_ASTC_5x5_KHR;if(W===Q$)return H===EJ?K.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:K.COMPRESSED_RGBA_ASTC_6x5_KHR;if(W===$$)return H===EJ?K.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:K.COMPRESSED_RGBA_ASTC_6x6_KHR;if(W===W$)return H===EJ?K.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:K.COMPRESSED_RGBA_ASTC_8x5_KHR;if(W===Z$)return H===EJ?K.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:K.COMPRESSED_RGBA_ASTC_8x6_KHR;if(W===K$)return H===EJ?K.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:K.COMPRESSED_RGBA_ASTC_8x8_KHR;if(W===H$)return H===EJ?K.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:K.COMPRESSED_RGBA_ASTC_10x5_KHR;if(W===Y$)return H===EJ?K.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:K.COMPRESSED_RGBA_ASTC_10x6_KHR;if(W===X$)return H===EJ?K.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:K.COMPRESSED_RGBA_ASTC_10x8_KHR;if(W===U$)return H===EJ?K.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:K.COMPRESSED_RGBA_ASTC_10x10_KHR;if(W===G$)return H===EJ?K.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:K.COMPRESSED_RGBA_ASTC_12x10_KHR;if(W===N$)return H===EJ?K.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:K.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(W===E$||W===q$||W===F$)if(K=Q.get("EXT_texture_compression_bptc"),K!==null){if(W===E$)return H===EJ?K.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:K.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(W===q$)return K.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(W===F$)return K.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(W===D$||W===O$||W===O6||W===R$)if(K=Q.get("EXT_texture_compression_rgtc"),K!==null){if(W===D$)return K.COMPRESSED_RED_RGTC1_EXT;if(W===O$)return K.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(W===O6)return K.COMPRESSED_RED_GREEN_RGTC2_EXT;if(W===R$)return K.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;if(W===H8)return J.UNSIGNED_INT_24_8;return J[W]!==void 0?J[W]:null}return{convert:$}}var gE=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,pE=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`;class HY{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(J,Q){if(this.texture===null){let $=new I6(J.texture);if(J.depthNear!==Q.depthNear||J.depthFar!==Q.depthFar)this.depthNear=J.depthNear,this.depthFar=J.depthFar;this.texture=$}}getMesh(J){if(this.texture!==null){if(this.mesh===null){let Q=J.cameras[0].viewport,$=new w9({vertexShader:gE,fragmentShader:pE,uniforms:{depthColor:{value:this.texture},depthWidth:{value:Q.z},depthHeight:{value:Q.w}}});this.mesh=new dJ(new O7(20,20),$)}}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}}class YY extends F9{constructor(J,Q){super();let $=this,W=null,Z=1,K=null,H="local-floor",Y=1,X=null,U=null,G=null,E=null,N=null,q=null,R=typeof XRWebGLBinding!=="undefined",V=new HY,F={},D=Q.getContextAttributes(),I=null,z=null,L=[],_=[],P=new X0,O=null,B=null,w=new pJ;w.viewport=new GJ;let f=new pJ;f.viewport=new GJ;let S=[w,f],p=new FW,r=null,C=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(i){let $0=L[i];if($0===void 0)$0=new q7,L[i]=$0;return $0.getTargetRaySpace()},this.getControllerGrip=function(i){let $0=L[i];if($0===void 0)$0=new q7,L[i]=$0;return $0.getGripSpace()},this.getHand=function(i){let $0=L[i];if($0===void 0)$0=new q7,L[i]=$0;return $0.getHandSpace()};function c(i){let $0=_.indexOf(i.inputSource);if($0===-1)return;let I0=L[$0];if(I0!==void 0)I0.update(i.inputSource,i.frame,X||K),I0.dispatchEvent({type:i.type,data:i.inputSource})}function n(){W.removeEventListener("select",c),W.removeEventListener("selectstart",c),W.removeEventListener("selectend",c),W.removeEventListener("squeeze",c),W.removeEventListener("squeezestart",c),W.removeEventListener("squeezeend",c),W.removeEventListener("end",n),W.removeEventListener("inputsourceschange",x);for(let i=0;i<L.length;i++){let $0=_[i];if($0===null)continue;_[i]=null,L[i].disconnect($0)}r=null,C=null,V.reset();for(let i in F)delete F[i];if(J.setRenderTarget(I),N=null,E=null,G=null,W=null,z=null,B0.stop(),$.isPresenting=!1,J.setPixelRatio(O),J.setSize(P.width,P.height,!1),B!==null){let i=B.camera;i.fov=B.fov,i.zoom=B.zoom,i.updateProjectionMatrix(),B=null}$.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(i){if(Z=i,$.isPresenting===!0)w0("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(i){if(H=i,$.isPresenting===!0)w0("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return X||K},this.setReferenceSpace=function(i){X=i},this.getBaseLayer=function(){return E!==null?E:N},this.getBinding=function(){if(G===null&&R)G=new XRWebGLBinding(W,Q);return G},this.getFrame=function(){return q},this.getSession=function(){return W},this.setSession=async function(i){if(W=i,W!==null){if(I=J.getRenderTarget(),W.addEventListener("select",c),W.addEventListener("selectstart",c),W.addEventListener("selectend",c),W.addEventListener("squeeze",c),W.addEventListener("squeezestart",c),W.addEventListener("squeezeend",c),W.addEventListener("end",n),W.addEventListener("inputsourceschange",x),D.xrCompatible!==!0)await Q.makeXRCompatible();if(O=J.getPixelRatio(),J.getSize(P),!(R&&("createProjectionLayer"in XRWebGLBinding.prototype))){let I0={antialias:D.antialias,alpha:!0,depth:D.depth,stencil:D.stencil,framebufferScaleFactor:Z};N=new XRWebGLLayer(W,Q,I0),W.updateRenderState({baseLayer:N}),J.setPixelRatio(1),J.setSize(N.framebufferWidth,N.framebufferHeight,!1),z=new tJ(N.framebufferWidth,N.framebufferHeight,{format:P9,type:K9,colorSpace:J.outputColorSpace,stencilBuffer:D.stencil,resolveDepthBuffer:N.ignoreDepthValues===!1,resolveStencilBuffer:N.ignoreDepthValues===!1,storeMultisampledDepthBuffer:N.ignoreDepthValues===!1,storeMultisampledStencilBuffer:N.ignoreDepthValues===!1})}else{let I0=null,y0=null,v0=null;if(D.depth)v0=D.stencil?Q.DEPTH24_STENCIL8:Q.DEPTH_COMPONENT24,I0=D.stencil?l9:x8,y0=D.stencil?H8:m9;let L0={colorFormat:Q.RGBA8,depthFormat:v0,scaleFactor:Z};G=this.getBinding(),E=G.createProjectionLayer(L0),W.updateRenderState({layers:[E]}),J.setPixelRatio(1),J.setSize(E.textureWidth,E.textureHeight,!1),z=new tJ(E.textureWidth,E.textureHeight,{format:P9,type:K9,depthTexture:new d9(E.textureWidth,E.textureHeight,y0,void 0,void 0,void 0,void 0,void 0,void 0,I0),stencilBuffer:D.stencil,colorSpace:J.outputColorSpace,samples:D.antialias?4:0,resolveDepthBuffer:E.ignoreDepthValues===!1,resolveStencilBuffer:E.ignoreDepthValues===!1,storeMultisampledDepthBuffer:E.ignoreDepthValues===!1,storeMultisampledStencilBuffer:E.ignoreDepthValues===!1})}z.isXRRenderTarget=!0,this.setFoveation(Y),X=null,K=await W.requestReferenceSpace(H),B0.setContext(W),B0.start(),$.isPresenting=!0,$.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(W!==null)return W.environmentBlendMode},this.getDepthTexture=function(){return V.getDepthTexture()};function x(i){for(let $0=0;$0<i.removed.length;$0++){let I0=i.removed[$0],y0=_.indexOf(I0);if(y0>=0)_[y0]=null,L[y0].disconnect(I0)}for(let $0=0;$0<i.added.length;$0++){let I0=i.added[$0],y0=_.indexOf(I0);if(y0===-1){for(let L0=0;L0<L.length;L0++)if(L0>=_.length){_.push(I0),y0=L0;break}else if(_[L0]===null){_[L0]=I0,y0=L0;break}if(y0===-1)break}let v0=L[y0];if(v0)v0.connect(I0)}}function Z0(i,$0){if($0===null)i.matrixWorld.copy(i.matrix);else i.matrixWorld.multiplyMatrices($0.matrixWorld,i.matrix);i.matrixWorldInverse.copy(i.matrixWorld).invert()}this.updateCamera=function(i){if(W===null)return;let{near:$0,far:I0}=i;if(V.texture!==null){if(V.depthNear>0)$0=V.depthNear;if(V.depthFar>0)I0=V.depthFar}if(p.near=f.near=w.near=$0,p.far=f.far=w.far=I0,r!==p.near||C!==p.far)W.updateRenderState({depthNear:p.near,depthFar:p.far}),r=p.near,C=p.far;p.layers.mask=i.layers.mask|6,w.layers.mask=p.layers.mask&-5,f.layers.mask=p.layers.mask&-3;let y0=i.parent,v0=p.cameras;Z0(p,y0);for(let L0=0;L0<v0.length;L0++)Z0(v0[L0],y0);if(p.projectionMatrix.copy(w.projectionMatrix),p.projectionMatrixInverse.copy(w.projectionMatrixInverse),B===null&&i.isPerspectiveCamera)B={camera:i,fov:i.fov,zoom:i.zoom};d(i,p,y0)};function d(i,$0,I0){if(I0===null)i.matrix.copy($0.matrixWorld);else i.matrix.copy(I0.matrixWorld),i.matrix.invert(),i.matrix.multiply($0.matrixWorld);if(i.matrix.decompose(i.position,i.quaternion,i.scale),i.updateMatrixWorld(!0),i.projectionMatrix.copy($0.projectionMatrix),i.projectionMatrixInverse.copy($0.projectionMatrixInverse),i.isPerspectiveCamera)i.fov=W8*2*Math.atan(1/i.projectionMatrix.elements[5]),i.zoom=1}this.getCamera=function(){return p},this.getFoveation=function(){if(E===null&&N===null)return;return Y},this.setFoveation=function(i){if(Y=i,E!==null)E.fixedFoveation=i;if(N!==null&&N.fixedFoveation!==void 0)N.fixedFoveation=i},this.hasDepthSensing=function(){return V.texture!==null},this.getDepthSensingMesh=function(){return V.getMesh(p)},this.getCameraTexture=function(i){return F[i]};let a=null;function Q0(i,$0){if(U=$0.getViewerPose(X||K),q=$0,U!==null){let I0=U.views;if(N!==null)J.setRenderTargetFramebuffer(z,N.framebuffer),J.setRenderTarget(z);let y0=!1;if(I0.length!==p.cameras.length)p.cameras.length=0,y0=!0;for(let i0=0;i0<I0.length;i0++){let x0=I0[i0],QJ=null;if(N!==null)QJ=N.getViewport(x0);else{let K0=G.getViewSubImage(E,x0);if(QJ=K0.viewport,i0===0)J.setRenderTargetTextures(z,K0.colorTexture,K0.depthStencilTexture),J.setRenderTarget(z)}let t=S[i0];if(t===void 0)t=new pJ,t.layers.enable(i0),t.viewport=new GJ,S[i0]=t;if(t.matrix.fromArray(x0.transform.matrix),t.matrix.decompose(t.position,t.quaternion,t.scale),t.projectionMatrix.fromArray(x0.projectionMatrix),t.projectionMatrixInverse.copy(t.projectionMatrix).invert(),t.viewport.set(QJ.x,QJ.y,QJ.width,QJ.height),i0===0)p.matrix.copy(t.matrix),p.matrix.decompose(p.position,p.quaternion,p.scale);if(y0===!0)p.cameras.push(t)}let v0=W.enabledFeatures;if(v0&&v0.includes("depth-sensing")&&W.depthUsage=="gpu-optimized"&&R){G=$.getBinding();let i0=G.getDepthInformation(I0[0]);if(i0&&i0.isValid&&i0.texture)V.init(i0,W.renderState)}if(v0&&v0.includes("camera-access")&&R){J.state.unbindTexture(),G=$.getBinding();for(let i0=0;i0<I0.length;i0++){let x0=I0[i0].camera;if(x0){let QJ=F[x0];if(!QJ)QJ=new I6,F[x0]=QJ;let t=G.getCameraImage(x0);QJ.sourceTexture=t}}}}for(let I0=0;I0<L.length;I0++){let y0=_[I0],v0=L[I0];if(y0!==null&&v0!==void 0)v0.update(y0,$0,X||K)}if(a)a(i,$0);if($0.detectedPlanes)$.dispatchEvent({type:"planesdetected",data:$0});q=null}let B0=new cH;B0.setAnimationLoop(Q0),this.setAnimationLoop=function(i){a=i},this.dispose=function(){}}}var mE=new s0,XY=new d0;XY.set(-1,0,0,0,1,0,0,0,1);function lE(J,Q){function $(F,D){if(F.matrixAutoUpdate===!0)F.updateMatrix();D.value.copy(F.matrix)}function W(F,D){if(D.color.getRGB(F.fogColor.value,QW(J)),D.isFog)F.fogNear.value=D.near,F.fogFar.value=D.far;else if(D.isFogExp2)F.fogDensity.value=D.density}function Z(F,D,I,z,L){if(D.isNodeMaterial)D.uniformsNeedUpdate=!1;else if(D.isMeshBasicMaterial)K(F,D);else if(D.isMeshLambertMaterial){if(K(F,D),D.envMap)F.envMapIntensity.value=D.envMapIntensity}else if(D.isMeshToonMaterial)K(F,D),E(F,D);else if(D.isMeshPhongMaterial){if(K(F,D),G(F,D),D.envMap)F.envMapIntensity.value=D.envMapIntensity}else if(D.isMeshStandardMaterial){if(K(F,D),N(F,D),D.isMeshPhysicalMaterial)q(F,D,L)}else if(D.isMeshMatcapMaterial)K(F,D),R(F,D);else if(D.isMeshDepthMaterial)K(F,D);else if(D.isMeshDistanceMaterial)K(F,D),V(F,D);else if(D.isMeshNormalMaterial)K(F,D);else if(D.isLineBasicMaterial){if(H(F,D),D.isLineDashedMaterial)Y(F,D)}else if(D.isPointsMaterial)X(F,D,I,z);else if(D.isSpriteMaterial)U(F,D);else if(D.isShadowMaterial)F.color.value.copy(D.color),F.opacity.value=D.opacity;else if(D.isShaderMaterial)D.uniformsNeedUpdate=!1}function K(F,D){if(F.opacity.value=D.opacity,D.color)F.diffuse.value.copy(D.color);if(D.emissive)F.emissive.value.copy(D.emissive).multiplyScalar(D.emissiveIntensity);if(D.map)F.map.value=D.map,$(D.map,F.mapTransform);if(D.alphaMap)F.alphaMap.value=D.alphaMap,$(D.alphaMap,F.alphaMapTransform);if(D.bumpMap){if(F.bumpMap.value=D.bumpMap,$(D.bumpMap,F.bumpMapTransform),F.bumpScale.value=D.bumpScale,D.side===lJ)F.bumpScale.value*=-1}if(D.normalMap){if(F.normalMap.value=D.normalMap,$(D.normalMap,F.normalMapTransform),F.normalScale.value.copy(D.normalScale),D.side===lJ)F.normalScale.value.negate()}if(D.displacementMap)F.displacementMap.value=D.displacementMap,$(D.displacementMap,F.displacementMapTransform),F.displacementScale.value=D.displacementScale,F.displacementBias.value=D.displacementBias;if(D.emissiveMap)F.emissiveMap.value=D.emissiveMap,$(D.emissiveMap,F.emissiveMapTransform);if(D.specularMap)F.specularMap.value=D.specularMap,$(D.specularMap,F.specularMapTransform);if(D.alphaTest>0)F.alphaTest.value=D.alphaTest;let I=Q.get(D),z=I.envMap,L=I.envMapRotation;if(z){if(F.envMap.value=z,F.envMapRotation.value.setFromMatrix4(mE.makeRotationFromEuler(L)).transpose(),z.isCubeTexture&&z.isRenderTargetTexture===!1)F.envMapRotation.value.premultiply(XY);F.reflectivity.value=D.reflectivity,F.ior.value=D.ior,F.refractionRatio.value=D.refractionRatio}if(D.lightMap)F.lightMap.value=D.lightMap,F.lightMapIntensity.value=D.lightMapIntensity,$(D.lightMap,F.lightMapTransform);if(D.aoMap)F.aoMap.value=D.aoMap,F.aoMapIntensity.value=D.aoMapIntensity,$(D.aoMap,F.aoMapTransform)}function H(F,D){if(F.diffuse.value.copy(D.color),F.opacity.value=D.opacity,D.map)F.map.value=D.map,$(D.map,F.mapTransform)}function Y(F,D){F.dashSize.value=D.dashSize,F.totalSize.value=D.dashSize+D.gapSize,F.scale.value=D.scale}function X(F,D,I,z){if(F.diffuse.value.copy(D.color),F.opacity.value=D.opacity,F.size.value=D.size*I,F.scale.value=z*0.5,D.map)F.map.value=D.map,$(D.map,F.uvTransform);if(D.alphaMap)F.alphaMap.value=D.alphaMap,$(D.alphaMap,F.alphaMapTransform);if(D.alphaTest>0)F.alphaTest.value=D.alphaTest}function U(F,D){if(F.diffuse.value.copy(D.color),F.opacity.value=D.opacity,F.rotation.value=D.rotation,D.map)F.map.value=D.map,$(D.map,F.mapTransform);if(D.alphaMap)F.alphaMap.value=D.alphaMap,$(D.alphaMap,F.alphaMapTransform);if(D.alphaTest>0)F.alphaTest.value=D.alphaTest}function G(F,D){F.specular.value.copy(D.specular),F.shininess.value=Math.max(D.shininess,0.0001)}function E(F,D){if(D.gradientMap)F.gradientMap.value=D.gradientMap}function N(F,D){if(F.metalness.value=D.metalness,D.metalnessMap)F.metalnessMap.value=D.metalnessMap,$(D.metalnessMap,F.metalnessMapTransform);if(F.roughness.value=D.roughness,D.roughnessMap)F.roughnessMap.value=D.roughnessMap,$(D.roughnessMap,F.roughnessMapTransform);if(D.envMap)F.envMapIntensity.value=D.envMapIntensity}function q(F,D,I){if(F.ior.value=D.ior,D.diffuseRoughness>0){if(F.diffuseRoughness.value=D.diffuseRoughness,D.diffuseRoughnessMap)F.diffuseRoughnessMap.value=D.diffuseRoughnessMap,$(D.diffuseRoughnessMap,F.diffuseRoughnessMapTransform)}if(D.sheen>0){if(F.sheenColor.value.copy(D.sheenColor).multiplyScalar(D.sheen),F.sheenRoughness.value=D.sheenRoughness,D.sheenColorMap)F.sheenColorMap.value=D.sheenColorMap,$(D.sheenColorMap,F.sheenColorMapTransform);if(D.sheenRoughnessMap)F.sheenRoughnessMap.value=D.sheenRoughnessMap,$(D.sheenRoughnessMap,F.sheenRoughnessMapTransform)}if(D.clearcoat>0){if(F.clearcoat.value=D.clearcoat,F.clearcoatRoughness.value=D.clearcoatRoughness,D.clearcoatMap)F.clearcoatMap.value=D.clearcoatMap,$(D.clearcoatMap,F.clearcoatMapTransform);if(D.clearcoatRoughnessMap)F.clearcoatRoughnessMap.value=D.clearcoatRoughnessMap,$(D.clearcoatRoughnessMap,F.clearcoatRoughnessMapTransform);if(D.clearcoatNormalMap){if(F.clearcoatNormalMap.value=D.clearcoatNormalMap,$(D.clearcoatNormalMap,F.clearcoatNormalMapTransform),F.clearcoatNormalScale.value.copy(D.clearcoatNormalScale),D.side===lJ)F.clearcoatNormalScale.value.negate()}}if(D.dispersion>0)F.dispersion.value=D.dispersion;if(D.retroreflectivity>0)F.retroreflectivity.value=D.retroreflectivity;if(D.iridescence>0){if(F.iridescence.value=D.iridescence,F.iridescenceIOR.value=D.iridescenceIOR,F.iridescenceThicknessMinimum.value=D.iridescenceThicknessMinimum,F.iridescenceThicknessMaximum.value=D.iridescenceThicknessMaximum,D.iridescenceMap)F.iridescenceMap.value=D.iridescenceMap,$(D.iridescenceMap,F.iridescenceMapTransform);if(D.iridescenceThicknessMap)F.iridescenceThicknessMap.value=D.iridescenceThicknessMap,$(D.iridescenceThicknessMap,F.iridescenceThicknessMapTransform)}if(D.transmission>0){if(F.transmission.value=D.transmission,F.transmissionSamplerMap.value=I.texture,F.transmissionSamplerSize.value.set(I.width,I.height),D.transmissionMap)F.transmissionMap.value=D.transmissionMap,$(D.transmissionMap,F.transmissionMapTransform);if(F.thickness.value=D.thickness,D.thicknessMap)F.thicknessMap.value=D.thicknessMap,$(D.thicknessMap,F.thicknessMapTransform);F.attenuationDistance.value=D.attenuationDistance,F.attenuationColor.value.copy(D.attenuationColor)}if(D.anisotropy>0){if(F.anisotropyVector.value.set(D.anisotropy*Math.cos(D.anisotropyRotation),D.anisotropy*Math.sin(D.anisotropyRotation)),D.anisotropyMap)F.anisotropyMap.value=D.anisotropyMap,$(D.anisotropyMap,F.anisotropyMapTransform)}if(F.specularIntensity.value=D.specularIntensity,F.specularColor.value.copy(D.specularColor),D.specularColorMap)F.specularColorMap.value=D.specularColorMap,$(D.specularColorMap,F.specularColorMapTransform);if(D.specularIntensityMap)F.specularIntensityMap.value=D.specularIntensityMap,$(D.specularIntensityMap,F.specularIntensityMapTransform)}function R(F,D){if(D.matcap)F.matcap.value=D.matcap}function V(F,D){let I=Q.get(D).light;F.referencePosition.value.setFromMatrixPosition(I.matrixWorld),F.nearDistance.value=I.shadow.camera.near,F.farDistance.value=I.shadow.camera.far}return{refreshFogUniforms:W,refreshMaterialUniforms:Z}}function dE(J,Q,$,W){let Z={},K={};function H(I,z){let L=z.program;W.uniformBlockBinding(I,L,Z[I.id])}function Y(I,z){let L=Z[I.id];if(L===void 0)R(I),L=X(I),Z[I.id]=L,I.addEventListener("dispose",F);let _=z.program;W.updateUBOMapping(I,_);let P=Q.render.frame;if(K[I.id]!==P)U(I),K[I.id]=P}function X(I){let z=J.createBuffer(),L=I.__size,_=I.usage;return J.bindBuffer(J.UNIFORM_BUFFER,z),J.bufferData(J.UNIFORM_BUFFER,L,_),J.bindBuffer(J.UNIFORM_BUFFER,null),z}function U(I){let z=Z[I.id],L=I.uniforms,_=I.__cache;J.bindBuffer(J.UNIFORM_BUFFER,z);for(let P=0,O=L.length;P<O;P++){let B=L[P];if(Array.isArray(B))for(let w=0,f=B.length;w<f;w++)G(B[w],P,w,_);else G(B,P,0,_)}J.bindBuffer(J.UNIFORM_BUFFER,null)}function G(I,z,L,_){if(N(I,z,L,_)===!0){let{__offset:P,value:O}=I;if(Array.isArray(O)){let B=0;for(let w=0;w<O.length;w++){let f=O[w],S=V(f,!0);E(f,I.__data,B),B+=S.storage/Float32Array.BYTES_PER_ELEMENT}}else E(O,I.__data,0);J.bufferSubData(J.UNIFORM_BUFFER,P,I.__data)}}function E(I,z,L){if(typeof I==="number"||typeof I==="boolean")z[L]=I;else if(I.isMatrix3)z[L]=I.elements[0],z[L+1]=I.elements[1],z[L+2]=I.elements[2],z[L+3]=0,z[L+4]=I.elements[3],z[L+5]=I.elements[4],z[L+6]=I.elements[5],z[L+7]=0,z[L+8]=I.elements[6],z[L+9]=I.elements[7],z[L+10]=I.elements[8],z[L+11]=0;else if(ArrayBuffer.isView(I))z.set(I.subarray(0,z.length-L),L);else I.toArray(z,L)}function N(I,z,L,_){let P=I.value,O=z+"_"+L;if(Array.isArray(P)){if(_[O]===void 0)_[O]=[];let B=_[O],w=!1;for(let f=0;f<P.length;f++)if(q(P[f],B,f)===!0)w=!0;return w}return q(P,_,O)}function q(I,z,L){if(z[L]===void 0){if(typeof I==="number"||typeof I==="boolean")z[L]=I;else if(ArrayBuffer.isView(I))z[L]=I.slice();else z[L]=I.clone();return!0}else{let _=z[L];if(typeof I==="number"||typeof I==="boolean"){if(_!==I)return z[L]=I,!0}else if(ArrayBuffer.isView(I))return!0;else if(_.equals(I)===!1)return _.copy(I),!0}return!1}function R(I){let z=I.uniforms,L=0,_=16;for(let O=0,B=z.length;O<B;O++){let w=Array.isArray(z[O])?z[O]:[z[O]];for(let f=0,S=w.length;f<S;f++){let p=w[f],r=Array.isArray(p.value)?p.value:[p.value],C=Array.isArray(z[O])||Array.isArray(p.value),c=L;for(let x=0,Z0=r.length;x<Z0;x++){let d=r[x],a=V(d,C),Q0=L%_,B0=Q0%a.boundary,i=Q0+B0;if(L+=B0,i!==0&&_-i<a.storage)L+=_-i;if(x===0)c=L;L+=a.storage}let n=p.type==="int"?Int32Array:p.type==="uint"?Uint32Array:Float32Array;p.__data=new n((L-c)/Float32Array.BYTES_PER_ELEMENT),p.__offset=c}}let P=L%_;if(P>0)L+=_-P;return I.__size=L,I.__cache={},this}function V(I,z){let L={boundary:0,storage:0};if(typeof I==="number"||typeof I==="boolean")L.boundary=4,L.storage=4;else if(I.isVector2)L.boundary=8,L.storage=8;else if(I.isVector3||I.isColor)L.boundary=16,L.storage=12;else if(I.isVector4)L.boundary=16,L.storage=16;else if(I.isMatrix3)L.boundary=16,L.storage=48;else if(I.isMatrix4)L.boundary=16,L.storage=64;else if(I.isTexture)w0("WebGLRenderer: Texture samplers can not be part of an uniforms group.");else if(ArrayBuffer.isView(I))L.boundary=16,L.storage=I.byteLength;else w0("WebGLRenderer: Unsupported uniform value type.",I);if(z===!0)L.boundary=16,L.storage=Math.ceil(L.storage/16)*16;return L}function F(I){let z=I.target;z.removeEventListener("dispose",F),J.deleteBuffer(Z[z.id]),delete Z[z.id],delete K[z.id]}function D(){for(let I in Z)J.deleteBuffer(Z[I]);Z={},K={}}return{bind:H,update:Y,dispose:D}}var uE=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),D9=null;function cE(){if(D9===null)D9=new b9(uE,16,16,Y8,q9),D9.name="DFG_LUT",D9.minFilter=rJ,D9.magFilter=rJ,D9.wrapS=U6,D9.wrapT=U6,D9.generateMipmaps=!1,D9.needsUpdate=!0;return D9}class nE{constructor(J={}){let{canvas:Q=PK(),context:$=null,depth:W=!0,stencil:Z=!1,alpha:K=!1,antialias:H=!1,premultipliedAlpha:Y=!0,preserveDrawingBuffer:X=!1,powerPreference:U="default",failIfMajorPerformanceCaveat:G=!1,reversedDepthBuffer:E=!1,outputBufferType:N=K9}=J;this.isWebGLRenderer=!0;let q;if($!==null){if(typeof WebGLRenderingContext!=="undefined"&&$ instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");q=$.getContextAttributes().alpha}else q=K;let R=N,V=new Set([mQ,pQ,gQ]),F=new Set([K9,m9,G7,H8,bQ,xQ]),D=new Uint32Array(4),I=new Int32Array(4),z={textures:[],min:[],max:[],resolution:[]},L=null,_=null,P=[],O=[],B=null;this.domElement=Q,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=E9,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let w=this,f=!1,S=null,p=null,r=null,C=null;this._outputColorSpace=VK;let c=0,n=0,x=null,Z0=-1,d=null,a=new GJ,Q0=new GJ,B0=null,i=new g0(0),$0=0,I0=Q.width,y0=Q.height,v0=1,L0=null,$J=null,i0=new GJ(0,0,I0,y0),x0=new GJ(0,0,I0,y0),QJ=!1,t=new x9,K0=new F7,U0=!1,z0=!1,V0=new s0,h0=new v,S0=new GJ,a0={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},r0=!1;function ZJ(){return x===null?v0:1}let y=$;function LJ(k,j){return Q.getContext(k,j)}let c0,RJ,D0,HJ,b0,l0,VJ,A,M,h,J0,e,Y0,E0,l,o,G0,T,s,u,W0,H0,F0;try{let k={alpha:!0,depth:W,stencil:Z,antialias:H,premultipliedAlpha:Y,preserveDrawingBuffer:X,powerPreference:U,failIfMajorPerformanceCaveat:G};if("setAttribute"in Q)Q.setAttribute("data-engine",`three.js r${TZ}`);if(Q.addEventListener("webglcontextlost",R0,!1),Q.addEventListener("webglcontextrestored",f0,!1),Q.addEventListener("webglcontextcreationerror",n0,!1),y===null){if(y=LJ("webgl2",k),y===null)if(LJ("webgl2"))throw new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes.");else throw new Error("THREE.WebGLRenderer: Error creating WebGL context.")}j0()}catch(k){throw Q.removeEventListener("webglcontextlost",R0,!1),Q.removeEventListener("webglcontextrestored",f0,!1),Q.removeEventListener("webglcontextcreationerror",n0,!1),p0("WebGLRenderer: "+k.message),k}function j0(){if(c0=new $5(y),c0.init(),W0=new xE(y,c0),RJ=new cN(y,c0,J,W0),D0=new hE(y,c0),RJ.reversedDepthBuffer&&E)D0.buffers.depth.setReversed(!0);p=y.createFramebuffer(),r=y.createFramebuffer(),C=y.createFramebuffer(),HJ=new K5(y),b0=new BE,l0=new bE(y,c0,D0,b0,RJ,W0,HJ),VJ=new Q5(w),A=new YU(y),H0=new dN(y,A),M=new W5(y,A,HJ,H0),h=new Y5(y,M,A,H0,HJ),T=new H5(y,RJ,l0),l=new nN(b0),J0=new VE(w,VJ,c0,RJ,H0,l),e=new lE(w,b0),Y0=new IE,E0=new TE(c0),G0=new lN(w,VJ,D0,h,q,Y),o=new fE(w,h,RJ),F0=new dE(y,HJ,RJ,D0),s=new uN(y,c0,HJ),u=new Z5(y,c0,HJ),HJ.programs=J0.programs,w.capabilities=RJ,w.extensions=c0,w.properties=b0,w.renderLists=Y0,w.shadowMap=o,w.state=D0,w.info=HJ}if(R!==K9)B=new U5(R,Q.width,Q.height,H,W,Z);let T0=new YY(w,y);this.xr=T0,this.getContext=function(){return y},this.getContextAttributes=function(){return y.getContextAttributes()},this.forceContextLoss=function(){let k=c0.get("WEBGL_lose_context");if(k)k.loseContext()},this.forceContextRestore=function(){let k=c0.get("WEBGL_lose_context");if(k)k.restoreContext()},this.getPixelRatio=function(){return v0},this.setPixelRatio=function(k){if(k===void 0)return;v0=k,this.setSize(I0,y0,!1)},this.getSize=function(k){return k.set(I0,y0)},this.setSize=function(k,j,m=!0){if(T0.isPresenting){w0("WebGLRenderer: Can't change size while VR device is presenting.");return}if(I0=k,y0=j,Q.width=Math.floor(k*v0),Q.height=Math.floor(j*v0),m===!0)Q.style.width=k+"px",Q.style.height=j+"px";if(B!==null)B.setSize(Q.width,Q.height);this.setViewport(0,0,k,j)},this.getDrawingBufferSize=function(k){return k.set(I0*v0,y0*v0).floor()},this.setDrawingBufferSize=function(k,j,m){I0=k,y0=j,v0=m,Q.width=Math.floor(k*m),Q.height=Math.floor(j*m),this.setViewport(0,0,k,j)},this.setEffects=function(k){if(R===K9){p0("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(k){for(let j=0;j<k.length;j++)if(k[j].isOutputPass===!0){w0("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}B.setEffects(k||[])},this.getCurrentViewport=function(k){return k.copy(a)},this.getViewport=function(k){return k.copy(i0)},this.setViewport=function(k,j,m,b){if(k.isVector4)i0.set(k.x,k.y,k.z,k.w);else i0.set(k,j,m,b);D0.viewport(a.copy(i0).multiplyScalar(ZJ()).round())},this.getScissor=function(k){return k.copy(x0)},this.setScissor=function(k,j,m,b){if(k.isVector4)x0.set(k.x,k.y,k.z,k.w);else x0.set(k,j,m,b);D0.scissor(Q0.copy(x0).multiplyScalar(ZJ()).round())},this.getScissorTest=function(){return QJ},this.setScissorTest=function(k){D0.setScissorTest(QJ=k)},this.setOpaqueSort=function(k){L0=k},this.setTransparentSort=function(k){$J=k},this.getClearColor=function(k){return k.copy(G0.getClearColor())},this.setClearColor=function(){G0.setClearColor(...arguments)},this.getClearAlpha=function(){return G0.getClearAlpha()},this.setClearAlpha=function(){G0.setClearAlpha(...arguments)},this.clear=function(k=!0,j=!0,m=!0){let b=0;if(k){let g=!1;if(x!==null){let q0=x.texture.format;g=V.has(q0)}if(g){let q0=x.texture.type,A0=F.has(q0),N0=G0.getClearColor(),k0=G0.getClearAlpha(),C0=N0.r,u0=N0.g,e0=N0.b;if(A0)D[0]=C0,D[1]=u0,D[2]=e0,D[3]=k0,y.clearBufferuiv(y.COLOR,0,D);else I[0]=C0,I[1]=u0,I[2]=e0,I[3]=k0,y.clearBufferiv(y.COLOR,0,I)}else b|=y.COLOR_BUFFER_BIT}if(j)b|=y.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0);if(m)b|=y.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295);if(b!==0)y.clear(b)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(k){k.setRenderer(this),S=k},this.dispose=function(){Q.removeEventListener("webglcontextlost",R0,!1),Q.removeEventListener("webglcontextrestored",f0,!1),Q.removeEventListener("webglcontextcreationerror",n0,!1),G0.dispose(),Y0.dispose(),E0.dispose(),l0.dispose(),b0.dispose(),VJ.dispose(),h.dispose(),M.dispose(),H0.dispose(),F0.dispose(),J0.dispose(),T0.dispose(),T0.removeEventListener("sessionstart",VW),T0.removeEventListener("sessionend",BW),s9.stop()};function R0(k){k.preventDefault(),$7("WebGLRenderer: Context Lost."),f=!0}function f0(){$7("WebGLRenderer: Context Restored."),f=!1;let k=HJ.autoReset,j=o.enabled,m=o.autoUpdate,b=o.needsUpdate,g=o.type;j0(),HJ.autoReset=k,o.enabled=j,o.autoUpdate=m,o.needsUpdate=b,o.type=g}function n0(k){p0("WebGLRenderer: A WebGL context could not be created. Reason: ",k.statusMessage)}function M0(k){let j=k.target;j.removeEventListener("dispose",M0),XJ(j)}function XJ(k){_J(k),b0.remove(k)}function _J(k){let j=b0.get(k).programs;if(j!==void 0){if(j.forEach(function(m){J0.releaseProgram(m)}),k.isShaderMaterial)J0.releaseShaderCache(k)}}this.renderBufferDirect=function(k,j,m,b,g,q0){if(j===null)j=a0;let A0=g.isMesh&&g.matrixWorld.determinantAffine()<0,N0=NY(k,j,m,b,g);D0.setMaterial(b,A0);let k0=m.index,C0=1;if(b.wireframe===!0){if(k0=M.getWireframeAttribute(m),k0===void 0)return;C0=2}let u0=m.drawRange,e0=m.attributes.position,_0=u0.start*C0,JJ=(u0.start+u0.count)*C0;if(q0!==null)_0=Math.max(_0,q0.start*C0),JJ=Math.min(JJ,(q0.start+q0.count)*C0);if(k0!==null)_0=Math.max(_0,0),JJ=Math.min(JJ,k0.count);else if(e0!==void 0&&e0!==null)_0=Math.max(_0,0),JJ=Math.min(JJ,e0.count);let MJ=JJ-_0;if(MJ<0||MJ===1/0)return;H0.setup(g,b,N0,m,k0);let qJ,NJ=s;if(k0!==null)qJ=A.get(k0),NJ=u,NJ.setIndex(qJ);if(g.isMesh)if(b.wireframe===!0)D0.setLineWidth(b.wireframeLinewidth*ZJ()),NJ.setMode(y.LINES);else NJ.setMode(y.TRIANGLES);else if(g.isLine){let TJ=b.linewidth;if(TJ===void 0)TJ=1;if(D0.setLineWidth(TJ*ZJ()),g.isLineSegments)NJ.setMode(y.LINES);else if(g.isLineLoop)NJ.setMode(y.LINE_LOOP);else NJ.setMode(y.LINE_STRIP)}else if(g.isPoints)NJ.setMode(y.POINTS);else if(g.isSprite)NJ.setMode(y.TRIANGLES);if(g.isBatchedMesh)if(!c0.get("WEBGL_multi_draw")){let{_multiDrawStarts:TJ,_multiDrawCounts:P0,_multiDrawCount:hJ}=g,KJ=k0?A.get(k0).bytesPerElement:1,i9=b0.get(b).currentProgram.getUniforms();for(let SJ=0;SJ<hJ;SJ++)i9.setValue(y,"_gl_DrawID",SJ),NJ.render(TJ[SJ]/KJ,P0[SJ])}else NJ.renderMultiDraw(g._multiDrawStarts,g._multiDrawCounts,g._multiDrawCount);else if(g.isInstancedMesh)NJ.renderInstances(_0,MJ,g.count);else if(m.isInstancedBufferGeometry){let TJ=m._maxInstanceCount!==void 0?m._maxInstanceCount:1/0,P0=Math.min(m.instanceCount,TJ);NJ.renderInstances(_0,MJ,P0)}else NJ.render(_0,MJ)};function R9(k,j,m,b){if(S!==null&&k.isNodeMaterial)S.setObject(b,k);if(U0===!0)l.setState(k,m,!1);if(k.transparent===!0&&k.side===N9&&k.forceSinglePass===!1)k.side=lJ,k.needsUpdate=!0,m8(k,j,b),k.side=f8,k.needsUpdate=!0,m8(k,j,b),k.side=N9;else m8(k,j,b)}this.compile=function(k,j,m=null){if(m===null)m=k;if(S!==null)S.renderStart(k,j,m);if(_=E0.get(m),_.init(j),O.push(_),m.traverseVisible(function(g){if(g.isLight&&g.layers.test(j.layers)){if(_.pushLight(g),g.castShadow)_.pushShadow(g)}}),k!==m)k.traverseVisible(function(g){if(g.isLight&&g.layers.test(j.layers)){if(_.pushLight(g),g.castShadow)_.pushShadow(g)}});if(_.setupLights(),S!==null)S.updateLights(_.state.lightsArray);if(z0=this.localClippingEnabled,U0=l.init(this.clippingPlanes,z0),U0===!0)l.setGlobalState(this.clippingPlanes,j);if(S!==null)o.render(_.state.shadowsArray,m,j);let b=new Set;if(k.traverse(function(g){if(!(g.isMesh||g.isPoints||g.isLine||g.isSprite))return;let q0=g.material;if(q0)if(Array.isArray(q0))for(let A0=0;A0<q0.length;A0++){let N0=q0[A0];R9(N0,m,j,g),b.add(N0)}else R9(q0,m,j,g),b.add(q0)}),_=O.pop(),S!==null)S.renderEnd();return b},this.compileAsync=function(k,j,m=null){let b=this.compile(k,j,m);return new Promise((g)=>{function q0(){if(b.forEach(function(A0){let k0=b0.get(A0).currentProgram;if(k0===void 0||k0.isReady())b.delete(A0)}),b.size===0){g(k);return}setTimeout(q0,10)}if(c0.get("KHR_parallel_shader_compile")!==null)q0();else setTimeout(q0,10)})};let p6=null;function UY(k){if(p6)p6(k)}function VW(){s9.stop()}function BW(){s9.start()}let s9=new cH;if(s9.setAnimationLoop(UY),typeof self!=="undefined")s9.setContext(self);this.setAnimationLoop=function(k){p6=k,T0.setAnimationLoop(k),k===null?s9.stop():s9.start()},T0.addEventListener("sessionstart",VW),T0.addEventListener("sessionend",BW),this.render=function(k,j){if(j!==void 0&&j.isCamera!==!0){p0("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(f===!0)return;if(S!==null)S.renderStart(k,j);let m=T0.enabled===!0&&T0.isPresenting===!0,b=B!==null&&(x===null||m)&&B.begin(w,x);if(k.matrixWorldAutoUpdate===!0)k.updateMatrixWorld();if(j.parent===null&&j.matrixWorldAutoUpdate===!0)j.updateMatrixWorld();if(T0.enabled===!0&&T0.isPresenting===!0&&(B===null||B.isCompositing()===!1)){if(T0.cameraAutoUpdate===!0)T0.updateCamera(j);j=T0.getCamera()}if(k.isScene===!0)k.onBeforeRender(w,k,j,x);if(_=E0.get(k,O.length),_.init(j),_.state.textureUnits=l0.getTextureUnits(),O.push(_),V0.multiplyMatrices(j.projectionMatrix,j.matrixWorldInverse),j.isArrayCamera)K0.setFromArrayCamera(j);else t.setFromProjectionMatrix(V0,A$,j.reversedDepth);if(z0=this.localClippingEnabled,U0=l.init(this.clippingPlanes,z0),L=Y0.get(k,P.length),L.init(),P.push(L),this.info.render.frame++,T0.enabled===!0&&T0.isPresenting===!0){let A0=w.xr.getDepthSensingMesh();if(A0!==null)m6(A0,j,-1/0,w.sortObjects)}if(m6(k,j,0,w.sortObjects),L.finish(),S!==null)S.updateLights(_.state.lightsArray);if(w.sortObjects===!0)L.sort(L0,$J);if(r0=T0.enabled===!1||T0.isPresenting===!1||T0.hasDepthSensing()===!1,r0)G0.addToRenderList(L,k);if(this.info.autoReset===!0)this.info.reset();if(U0===!0)l.beginShadows();let g=_.state.shadowsArray;if(o.render(g,k,j),U0===!0)l.endShadows();if((b&&B.hasRenderPass())===!1){let{opaque:A0,transmissive:N0}=L;if(_.setupLights(),j.isArrayCamera){let k0=j.cameras;if(N0.length>0)for(let C0=0,u0=k0.length;C0<u0;C0++){let e0=k0[C0];IW(A0,N0,k,e0)}if(r0)G0.render(k);for(let C0=0,u0=k0.length;C0<u0;C0++){let e0=k0[C0];zW(L,k,e0,e0.viewport)}}else{if(N0.length>0)IW(A0,N0,k,j);if(r0)G0.render(k);zW(L,k,j)}}if(x!==null&&n===0)l0.updateMultisampleRenderTarget(x),l0.updateRenderTargetMipmap(x);if(b)B.end(w);if(k.isScene===!0)k.onAfterRender(w,k,j);if(H0.resetDefaultState(),Z0=-1,d=null,O.pop(),O.length>0){if(_=O[O.length-1],l0.setTextureUnits(_.state.textureUnits),U0===!0)l.setGlobalState(w.clippingPlanes,_.state.camera)}else _=null;if(P.pop(),P.length>0)L=P[P.length-1];else L=null;if(S!==null)S.renderEnd()};function m6(k,j,m,b){if(k.visible===!1)return;if(k.layers.test(j.layers)){if(k.isGroup)m=k.renderOrder;else if(k.isLOD){if(k.autoUpdate===!0)k.update(j)}else if(k.isLight){if(_.pushLight(k),k.castShadow)_.pushShadow(k)}else if(k.isSprite){let A0=j.isArrayCamera?K0:t;if(!k.frustumCulled||k.intersectsFrustum(A0)){if(b)S0.setFromMatrixPosition(k.matrixWorld).applyMatrix4(V0);let N0=h.update(k),k0=k.material;if(k0.visible)L.push(k,N0,k0,m,S0.z,null,j)}}else if(k.isMesh||k.isLine||k.isPoints){let A0=j.isArrayCamera?K0:t;if(!k.frustumCulled||k.intersectsFrustum(A0)){let N0=h.update(k),k0=k.material;if(b){if(k.boundingSphere!==void 0){if(k.boundingSphere===null)k.computeBoundingSphere();S0.copy(k.boundingSphere.center)}else{if(N0.boundingSphere===null)N0.computeBoundingSphere();S0.copy(N0.boundingSphere.center)}S0.applyMatrix4(k.matrixWorld).applyMatrix4(V0)}if(Array.isArray(k0)){let C0=N0.groups;for(let u0=0,e0=C0.length;u0<e0;u0++){let _0=C0[u0],JJ=k0[_0.materialIndex];if(JJ&&JJ.visible)L.push(k,N0,JJ,m,S0.z,_0,j)}}else if(k0.visible)L.push(k,N0,k0,m,S0.z,null,j)}}}let q0=k.children;for(let A0=0,N0=q0.length;A0<N0;A0++)m6(q0[A0],j,m,b)}function zW(k,j,m,b){let{opaque:g,transmissive:q0,transparent:A0}=k;if(_.setupLightsView(m),U0===!0)l.setGlobalState(w.clippingPlanes,m);if(b)D0.viewport(a.copy(b));if(g.length>0)A7(g,j,m);if(q0.length>0)A7(q0,j,m);if(A0.length>0)A7(A0,j,m);D0.buffers.depth.setTest(!0),D0.buffers.depth.setMask(!0),D0.buffers.color.setMask(!0),D0.setPolygonOffset(!1)}function IW(k,j,m,b){if((m.isScene===!0?m.overrideMaterial:null)!==null)return;if(_.state.transmissionRenderTarget[b.id]===void 0){let _0=c0.has("EXT_color_buffer_half_float")||c0.has("EXT_color_buffer_float");_.state.transmissionRenderTarget[b.id]=new tJ(1,1,{generateMipmaps:!0,type:_0?q9:K9,minFilter:p9,samples:Math.max(4,RJ.samples),stencilBuffer:Z,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:t0.workingColorSpace})}let q0=_.state.transmissionRenderTarget[b.id],A0=b.viewport||a;q0.setSize(A0.z*w.transmissionResolutionScale,A0.w*w.transmissionResolutionScale);let N0=w.getRenderTarget(),k0=w.getActiveCubeFace(),C0=w.getActiveMipmapLevel();if(w.setRenderTarget(q0),w.getClearColor(i),$0=w.getClearAlpha(),$0<1)w.setClearColor(16777215,0.5);if(w.clear(),r0)G0.render(m);let u0=w.toneMapping;w.toneMapping=E9;let e0=b.viewport;if(b.viewport!==void 0)b.viewport=void 0;if(_.setupLightsView(b),U0===!0)l.setGlobalState(w.clippingPlanes,b);if(A7(k,m,b),l0.updateMultisampleRenderTarget(q0),l0.updateRenderTargetMipmap(q0),c0.has("WEBGL_multisampled_render_to_texture")===!1){let _0=!1;for(let JJ=0,MJ=j.length;JJ<MJ;JJ++){let qJ=j[JJ],{object:NJ,geometry:TJ,material:P0,group:hJ}=qJ;if(P0.side===N9&&NJ.layers.test(b.layers)){let KJ=P0.side;P0.side=lJ,P0.needsUpdate=!0,AW(NJ,m,b,TJ,P0,hJ),P0.side=KJ,P0.needsUpdate=!0,_0=!0}}if(_0===!0)l0.updateMultisampleRenderTarget(q0),l0.updateRenderTargetMipmap(q0)}if(w.setRenderTarget(N0,k0,C0),w.setClearColor(i,$0),e0!==void 0)b.viewport=e0;w.toneMapping=u0}function A7(k,j,m){let b=j.isScene===!0?j.overrideMaterial:null;for(let g=0,q0=k.length;g<q0;g++){let A0=k[g],{object:N0,geometry:k0,group:C0}=A0,u0=A0.material;if(u0.allowOverride===!0&&b!==null)u0=b;if(N0.layers.test(m.layers))AW(N0,j,m,k0,u0,C0)}}function AW(k,j,m,b,g,q0){if(S!==null&&g.isNodeMaterial)S.setObject(k,g);if(k.onBeforeRender(w,j,m,b,g,q0),k.modelViewMatrix.multiplyMatrices(m.matrixWorldInverse,k.matrixWorld),k.normalMatrix.getNormalMatrix(k.modelViewMatrix),g.onBeforeRender(w,j,m,b,k,q0),g.transparent===!0&&g.side===N9&&g.forceSinglePass===!1)g.side=lJ,g.needsUpdate=!0,w.renderBufferDirect(m,j,b,g,k,q0),g.side=f8,g.needsUpdate=!0,w.renderBufferDirect(m,j,b,g,k,q0),g.side=N9;else w.renderBufferDirect(m,j,b,g,k,q0);k.onAfterRender(w,j,m,b,g,q0)}function _W(k){let j=0;for(let m of k)if(m.texture!==null)j++;return j}function m8(k,j,m){if(j.isScene!==!0)j=a0;let b=b0.get(k),g=_.state.lights,q0=_.state.shadowsArray,A0=g.state.version,N0=J0.getParameters(k,g.state,q0,j,m,_.state.lightProbeGridArray),k0=J0.getProgramCacheKey(N0),C0=b.programs;b.environment=k.isMeshStandardMaterial||k.isMeshLambertMaterial||k.isMeshPhongMaterial?j.environment:null,b.fog=j.fog;let u0=k.isMeshStandardMaterial||k.isMeshLambertMaterial&&!k.envMap||k.isMeshPhongMaterial&&!k.envMap;if(b.envMap=VJ.get(k.envMap||b.environment,u0),b.envMapRotation=b.environment!==null&&k.envMap===null?j.environmentRotation:k.envMapRotation,C0===void 0)k.addEventListener("dispose",M0),C0=new Map,b.programs=C0,b.programVariants=new Map;let e0=C0.get(k0);if(e0!==void 0){if(b.currentProgram===e0&&b.lightsStateVersion===A0)return CW(k,N0),e0}else{if(N0.uniforms=J0.getUniforms(k),S!==null&&k.isNodeMaterial)S.build(k,m,N0);k.onBeforeCompile(N0,w),e0=J0.acquireProgram(N0,k0),C0.set(k0,e0),b.uniforms=N0.uniforms}let _0=b.uniforms;if(!k.isShaderMaterial&&!k.isRawShaderMaterial||k.clipping===!0)_0.clippingPlanes=l.uniform;if(CW(k,N0),b.needsLights=qY(k),b.lightsStateVersion=A0,b.needsLights)_0.ambientLightColor.value=g.state.ambient,_0.lightProbe.value=g.state.probe,_0.sunLights.value=g.state.sun,_0.sunLightShadows.value=g.state.sunShadow,_0.directionalLights.value=g.state.directional,_0.directionalLightShadows.value=g.state.directionalShadow,_0.spotLights.value=g.state.spot,_0.spotLightShadows.value=g.state.spotShadow,_0.rectAreaLights.value=g.state.rectArea,_0.ltc_1.value=g.state.rectAreaLTC1,_0.ltc_2.value=g.state.rectAreaLTC2,_0.pointLights.value=g.state.point,_0.pointLightShadows.value=g.state.pointShadow,_0.hemisphereLights.value=g.state.hemi,_0.sunShadowMatrix.value=g.state.sunShadowMatrix,_0.sunShadowCascade.value=g.state.sunShadowCascade,_0.directionalShadowMatrix.value=g.state.directionalShadowMatrix,_0.spotLightMatrix.value=g.state.spotLightMatrix,_0.spotLightMap.value=g.state.spotLightMap,_0.pointShadowMatrix.value=g.state.pointShadowMatrix;return b.numLightProbeGrids=_W(_.state.lightProbeGridArray),b.currentProgram=e0,b.uniformsList=null,e0}function GY(k,j,m,b,g){let q0=b0.get(k),A0=q0.currentProgram.id+","+b+","+g,N0=q0.programVariants.get(A0);if(N0===void 0)N0=m8(k,j,m),q0.programVariants.set(A0,N0);else q0.currentProgram=N0,q0.uniformsList=null,q0.outputColorSpace=b,q0.toneMapping=g;return N0}function PW(k){if(k.uniformsList===null){let j=k.currentProgram.getUniforms();k.uniformsList=z7.seqWithValue(j.seq,k.uniforms)}return k.uniformsList}function CW(k,j){let m=b0.get(k);m.outputColorSpace=j.outputColorSpace,m.batching=j.batching,m.batchingColor=j.batchingColor,m.instancing=j.instancing,m.instancingColor=j.instancingColor,m.instancingMorph=j.instancingMorph,m.skinning=j.skinning,m.morphTargets=j.morphTargets,m.morphNormals=j.morphNormals,m.morphColors=j.morphColors,m.morphTargetsCount=j.morphTargetsCount,m.numClippingPlanes=j.numClippingPlanes,m.numIntersection=j.numClipIntersection,m.vertexAlphas=j.vertexAlphas,m.vertexTangents=j.vertexTangents,m.toneMapping=j.toneMapping}function NY(k,j,m,b,g){if(j.isScene!==!0)j=a0;l0.resetTextureUnits();let q0=j.fog,A0=b.isMeshStandardMaterial||b.isMeshLambertMaterial||b.isMeshPhongMaterial?j.environment:null,N0=x===null?w.outputColorSpace:x.isXRRenderTarget===!0?x.texture.colorSpace:t0.workingColorSpace,k0=b.isMeshStandardMaterial||b.isMeshLambertMaterial&&!b.envMap||b.isMeshPhongMaterial&&!b.envMap,C0=VJ.get(b.envMap||A0,k0),u0=b.vertexColors===!0&&!!m.attributes.color&&m.attributes.color.itemSize===4,e0=!!m.attributes.tangent&&(!!b.normalMap||b.anisotropy>0),_0=!!m.morphAttributes.position,JJ=!!m.morphAttributes.normal,MJ=!!m.morphAttributes.color,qJ=E9;if(b.toneMapped){if(x===null||x.isXRRenderTarget===!0)qJ=w.toneMapping}let NJ=m.morphAttributes.position||m.morphAttributes.normal||m.morphAttributes.color,TJ=NJ!==void 0?NJ.length:0,P0=b0.get(b),hJ=_.state.lights;if(U0===!0){if(z0===!0||k!==d){let FJ=k===d&&b.id===Z0;l.setState(b,k,FJ)}}let KJ=!1,i9=!1;if(b.version===P0.__version){if(P0.needsLights&&P0.lightsStateVersion!==hJ.state.version)KJ=!0;else if(g.isBatchedMesh&&P0.batching===!1)KJ=!0;else if(!g.isBatchedMesh&&P0.batching===!0)KJ=!0;else if(g.isBatchedMesh&&P0.batchingColor===!0&&g._colorsTexture===null)KJ=!0;else if(g.isBatchedMesh&&P0.batchingColor===!1&&g._colorsTexture!==null)KJ=!0;else if(g.isInstancedMesh&&P0.instancing===!1)KJ=!0;else if(!g.isInstancedMesh&&P0.instancing===!0)KJ=!0;else if(g.isSkinnedMesh&&P0.skinning===!1)KJ=!0;else if(!g.isSkinnedMesh&&P0.skinning===!0)KJ=!0;else if(g.isInstancedMesh&&P0.instancingColor===!0&&g.instanceColor===null)KJ=!0;else if(g.isInstancedMesh&&P0.instancingColor===!1&&g.instanceColor!==null)KJ=!0;else if(g.isInstancedMesh&&P0.instancingMorph===!0&&g.morphTexture===null)KJ=!0;else if(g.isInstancedMesh&&P0.instancingMorph===!1&&g.morphTexture!==null)KJ=!0;else if(P0.envMap!==C0)KJ=!0;else if(b.fog===!0&&P0.fog!==q0)KJ=!0;else if(P0.numClippingPlanes!==void 0&&(P0.numClippingPlanes!==l.numPlanes||P0.numIntersection!==l.numIntersection))KJ=!0;else if(P0.vertexAlphas!==u0)KJ=!0;else if(P0.vertexTangents!==e0)KJ=!0;else if(P0.morphTargets!==_0)KJ=!0;else if(P0.morphNormals!==JJ)KJ=!0;else if(P0.morphColors!==MJ)KJ=!0;else if(P0.morphTargetsCount!==TJ)KJ=!0;else if(P0.numLightProbeGrids!==_W(_.state.lightProbeGridArray))KJ=!0;else if(P0.outputColorSpace!==N0||P0.toneMapping!==qJ)i9=!0}else KJ=!0,P0.__version=b.version;let SJ=P0.currentProgram;if(KJ===!0||i9===!0){if(SJ=i9===!0?GY(b,j,g,N0,qJ):m8(b,j,g),S&&b.isNodeMaterial)S.onUpdateProgram(b,SJ,P0)}let _7=!1,T9=!1,o9=!1,WJ=SJ.getUniforms(),wJ=P0.uniforms;if(D0.useProgram(SJ.program))_7=!0,T9=!0,o9=!0;if(b.id!==Z0)Z0=b.id,T9=!0;if(_7||d!==k){if(D0.buffers.depth.getReversed()&&k.reversedDepth!==!0)k._reversedDepth=!0,k.updateProjectionMatrix();WJ.setValue(y,"projectionMatrix",k.projectionMatrix),WJ.setValue(y,"viewMatrix",k.matrixWorldInverse);let PJ=WJ.map.cameraPosition;if(PJ!==void 0)PJ.setValue(y,h0.setFromMatrixPosition(k.matrixWorld));if(RJ.logarithmicDepthBuffer)WJ.setValue(y,"logDepthBufFC",2/(Math.log(k.far+1)/Math.LN2));if(b.isMeshPhongMaterial||b.isMeshToonMaterial||b.isMeshLambertMaterial||b.isMeshBasicMaterial||b.isMeshStandardMaterial||b.isShaderMaterial)WJ.setValue(y,"isOrthographic",k.isOrthographicCamera===!0);if(d!==k)d=k,T9=!0,o9=!0}if(P0.needsLights){if(hJ.state.sunShadowMap.length>0)WJ.setValue(y,"sunShadowMap",hJ.state.sunShadowMap,l0);if(hJ.state.directionalShadowMap.length>0)WJ.setValue(y,"directionalShadowMap",hJ.state.directionalShadowMap,l0);if(hJ.state.spotShadowMap.length>0)WJ.setValue(y,"spotShadowMap",hJ.state.spotShadowMap,l0);if(hJ.state.pointShadowMap.length>0)WJ.setValue(y,"pointShadowMap",hJ.state.pointShadowMap,l0)}if(g.isSkinnedMesh){WJ.setOptional(y,g,"bindMatrix"),WJ.setOptional(y,g,"bindMatrixInverse");let FJ=g.skeleton;if(FJ){if(FJ.boneTexture===null)FJ.computeBoneTexture();WJ.setValue(y,"boneTexture",FJ.boneTexture,l0)}}if(g.isBatchedMesh){if(WJ.setOptional(y,g,"batchingTexture"),WJ.setValue(y,"batchingTexture",g._matricesTexture,l0),WJ.setOptional(y,g,"batchingIdTexture"),WJ.setValue(y,"batchingIdTexture",g._indirectTexture,l0),WJ.setOptional(y,g,"batchingColorTexture"),g._colorsTexture!==null)WJ.setValue(y,"batchingColorTexture",g._colorsTexture,l0)}let J9=m.morphAttributes;if(J9.position!==void 0||J9.normal!==void 0||J9.color!==void 0)T.update(g,m,SJ);if(T9||P0.receiveShadow!==g.receiveShadow)P0.receiveShadow=g.receiveShadow,WJ.setValue(y,"receiveShadow",g.receiveShadow);if((b.isMeshStandardMaterial||b.isMeshLambertMaterial||b.isMeshPhongMaterial)&&b.envMap===null&&j.environment!==null)wJ.envMapIntensity.value=j.environmentIntensity;if(wJ.dfgLUT!==void 0)wJ.dfgLUT.value=cE();if(T9){if(WJ.setValue(y,"toneMappingExposure",w.toneMappingExposure),P0.needsLights)EY(wJ,o9);if(q0&&b.fog===!0)e.refreshFogUniforms(wJ,q0);if(e.refreshMaterialUniforms(wJ,b,v0,y0,_.state.transmissionRenderTarget[k.id]),P0.needsLights&&P0.numLightProbeGrids>0){let FJ=z,PJ=0;for(let M9 of _.state.lightProbeGridArray){if(M9.texture===null)continue;FJ.textures[PJ]=M9.texture,FJ.min[PJ]=M9.boundingBox.min,FJ.max[PJ]=M9.boundingBox.max,FJ.resolution[PJ]=M9.resolution,PJ++}for(let M9 in FJ)FJ[M9].length=PJ;wJ.probesSH.value=FJ.textures,wJ.probesMin.value=FJ.min,wJ.probesMax.value=FJ.max,wJ.probesResolution.value=FJ.resolution}z7.upload(y,PW(P0),wJ,l0)}if(b.isShaderMaterial&&b.uniformsNeedUpdate===!0)z7.upload(y,PW(P0),wJ,l0),b.uniformsNeedUpdate=!1;if(b.isSpriteMaterial)WJ.setValue(y,"center",g.center);if(WJ.setValue(y,"modelViewMatrix",g.modelViewMatrix),WJ.setValue(y,"normalMatrix",g.normalMatrix),WJ.setValue(y,"modelMatrix",g.matrixWorld),b.uniformsGroups!==void 0){let FJ=b.uniformsGroups;for(let PJ=0,M9=FJ.length;PJ<M9;PJ++){let TW=FJ[PJ];F0.update(TW,SJ),F0.bind(TW,SJ)}}return SJ}function EY(k,j){k.ambientLightColor.needsUpdate=j,k.lightProbe.needsUpdate=j,k.sunLights.needsUpdate=j,k.sunLightShadows.needsUpdate=j,k.directionalLights.needsUpdate=j,k.directionalLightShadows.needsUpdate=j,k.pointLights.needsUpdate=j,k.pointLightShadows.needsUpdate=j,k.spotLights.needsUpdate=j,k.spotLightShadows.needsUpdate=j,k.rectAreaLights.needsUpdate=j,k.hemisphereLights.needsUpdate=j}function qY(k){return k.isMeshLambertMaterial||k.isMeshToonMaterial||k.isMeshPhongMaterial||k.isMeshStandardMaterial||k.isShadowMaterial||k.isShaderMaterial&&k.lights===!0}this.getActiveCubeFace=function(){return c},this.getActiveMipmapLevel=function(){return n},this.getRenderTarget=function(){return x},this.setRenderTargetTextures=function(k,j,m){let b=b0.get(k);if(b.__autoAllocateDepthBuffer=k.resolveDepthBuffer===!1,b.__autoAllocateDepthBuffer===!1)b.__useRenderToTexture=!1;b0.get(k.texture).__webglTexture=j,b0.get(k.depthTexture).__webglTexture=b.__autoAllocateDepthBuffer?void 0:m,b.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(k,j){let m=b0.get(k);m.__webglFramebuffer=j,m.__useDefaultFramebuffer=j===void 0},this.setRenderTarget=function(k,j=0,m=0){x=k,c=j,n=m;let b=null,g=!1,q0=!1;if(k){let N0=b0.get(k);if(N0.__useDefaultFramebuffer!==void 0){D0.bindFramebuffer(y.FRAMEBUFFER,N0.__webglFramebuffer),a.copy(k.viewport),Q0.copy(k.scissor),B0=k.scissorTest,D0.viewport(a),D0.scissor(Q0),D0.setScissorTest(B0),Z0=-1;return}else if(N0.__webglFramebuffer===void 0)l0.setupRenderTarget(k);else if(N0.__hasExternalTextures)l0.rebindTextures(k,b0.get(k.texture).__webglTexture,b0.get(k.depthTexture).__webglTexture);else if(k.depthBuffer){let u0=k.depthTexture;if(N0.__boundDepthTexture!==u0){if(u0!==null&&b0.has(u0)&&(k.width!==u0.image.width||k.height!==u0.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");l0.setupDepthRenderbuffer(k)}}let k0=k.texture;if(k0.isData3DTexture||k0.isDataArrayTexture||k0.isCompressedArrayTexture)q0=!0;let C0=b0.get(k).__webglFramebuffer;if(k.isWebGLCubeRenderTarget){if(Array.isArray(C0[j]))b=C0[j][m];else b=C0[j];g=!0}else if(k.samples>0&&l0.useMultisampledRTT(k)===!1)b=b0.get(k).__webglMultisampledFramebuffer;else if(Array.isArray(C0))b=C0[m];else b=C0;a.copy(k.viewport),Q0.copy(k.scissor),B0=k.scissorTest}else a.copy(i0).multiplyScalar(v0).floor(),Q0.copy(x0).multiplyScalar(v0).floor(),B0=QJ;if(m!==0)b=p;if(D0.bindFramebuffer(y.FRAMEBUFFER,b))D0.drawBuffers(k,b);if(D0.viewport(a),D0.scissor(Q0),D0.setScissorTest(B0),g){let N0=b0.get(k.texture);y.framebufferTexture2D(y.FRAMEBUFFER,y.COLOR_ATTACHMENT0,y.TEXTURE_CUBE_MAP_POSITIVE_X+j,N0.__webglTexture,m)}else if(q0){let N0=j;for(let k0=0;k0<k.textures.length;k0++){let C0=b0.get(k.textures[k0]);y.framebufferTextureLayer(y.FRAMEBUFFER,y.COLOR_ATTACHMENT0+k0,C0.__webglTexture,m,N0)}}else if(k!==null&&m!==0){let N0=b0.get(k.texture);y.framebufferTexture2D(y.FRAMEBUFFER,y.COLOR_ATTACHMENT0,y.TEXTURE_2D,N0.__webglTexture,m)}Z0=-1};function wW(k){let j=b0.get(k);if(j.__readFormat!==k.format||j.__readType!==k.type)j.__readFormat=k.format,j.__readType=k.type,j.__formatReadable=RJ.textureFormatReadable(k.format),j.__typeReadable=RJ.textureTypeReadable(k.type);return j}if(this.readRenderTargetPixels=function(k,j,m,b,g,q0,A0,N0=0){if(!(k&&k.isWebGLRenderTarget)){p0("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let k0=b0.get(k).__webglFramebuffer;if(k.isWebGLCubeRenderTarget&&A0!==void 0){if(k0=k0[A0],Array.isArray(k0))k0=k0[0]}if(k0){D0.bindFramebuffer(y.FRAMEBUFFER,k0);try{let C0=k.textures[N0],u0=C0.format,e0=C0.type;if(k.textures.length>1)y.readBuffer(y.COLOR_ATTACHMENT0+N0);let _0=wW(C0);if(_0.__formatReadable===!1){p0("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(_0.__typeReadable===!1){p0("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}if(j>=0&&j<=k.width-b&&(m>=0&&m<=k.height-g))y.readPixels(j,m,b,g,W0.convert(u0),W0.convert(e0),q0)}finally{let C0=x!==null?b0.get(x).__webglFramebuffer:null;D0.bindFramebuffer(y.FRAMEBUFFER,C0)}}},this.readRenderTargetPixelsAsync=async function(k,j,m,b,g,q0,A0,N0=0){if(!(k&&k.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let k0=b0.get(k).__webglFramebuffer;if(k.isWebGLCubeRenderTarget&&A0!==void 0){if(k0=k0[A0],Array.isArray(k0))k0=k0[0]}if(k0)if(j>=0&&j<=k.width-b&&(m>=0&&m<=k.height-g)){D0.bindFramebuffer(y.FRAMEBUFFER,k0);let C0=k.textures[N0],u0=C0.format,e0=C0.type;if(k.textures.length>1)y.readBuffer(y.COLOR_ATTACHMENT0+N0);let _0=wW(C0);if(_0.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(_0.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let JJ=y.createBuffer();y.bindBuffer(y.PIXEL_PACK_BUFFER,JJ),y.bufferData(y.PIXEL_PACK_BUFFER,q0.byteLength,y.STREAM_READ),y.readPixels(j,m,b,g,W0.convert(u0),W0.convert(e0),0),y.bindBuffer(y.PIXEL_PACK_BUFFER,null);let MJ=x!==null?b0.get(x).__webglFramebuffer:null;D0.bindFramebuffer(y.FRAMEBUFFER,MJ);let qJ=y.fenceSync(y.SYNC_GPU_COMMANDS_COMPLETE,0);return y.flush(),await wK(y,qJ,4),y.bindBuffer(y.PIXEL_PACK_BUFFER,JJ),y.getBufferSubData(y.PIXEL_PACK_BUFFER,0,q0),y.bindBuffer(y.PIXEL_PACK_BUFFER,null),y.deleteBuffer(JJ),y.deleteSync(qJ),q0}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(k,j=null,m=0){let b=Math.pow(2,-m),g=Math.floor(k.image.width*b),q0=Math.floor(k.image.height*b),A0=j!==null?j.x:0,N0=j!==null?j.y:0;l0.setTexture2D(k,0),y.copyTexSubImage2D(y.TEXTURE_2D,m,0,0,A0,N0,g,q0),D0.unbindTexture()},this.copyTextureToTexture=function(k,j,m=null,b=null,g=0,q0=0){let A0,N0,k0,C0,u0,e0,_0,JJ,MJ,qJ=k.isCompressedTexture?k.mipmaps[q0]:k.image;if(m!==null)A0=m.max.x-m.min.x,N0=m.max.y-m.min.y,k0=m.isBox3?m.max.z-m.min.z:1,C0=m.min.x,u0=m.min.y,e0=m.isBox3?m.min.z:0;else{let WJ=Math.pow(2,-g);if(A0=Math.floor(qJ.width*WJ),N0=Math.floor(qJ.height*WJ),k.isDataArrayTexture)k0=qJ.depth;else if(k.isData3DTexture)k0=Math.floor(qJ.depth*WJ);else k0=1;C0=0,u0=0,e0=0}if(b!==null)_0=b.x,JJ=b.y,MJ=b.z;else _0=0,JJ=0,MJ=0;let NJ=W0.convert(j.format),TJ=W0.convert(j.type),P0;if(j.isData3DTexture)l0.setTexture3D(j,0),P0=y.TEXTURE_3D;else if(j.isDataArrayTexture||j.isCompressedArrayTexture)l0.setTexture2DArray(j,0),P0=y.TEXTURE_2D_ARRAY;else l0.setTexture2D(j,0),P0=y.TEXTURE_2D;D0.activeTexture(y.TEXTURE0),D0.pixelStorei(y.UNPACK_FLIP_Y_WEBGL,j.flipY),D0.pixelStorei(y.UNPACK_PREMULTIPLY_ALPHA_WEBGL,j.premultiplyAlpha),D0.pixelStorei(y.UNPACK_ALIGNMENT,j.unpackAlignment);let hJ=D0.getParameter(y.UNPACK_ROW_LENGTH),KJ=D0.getParameter(y.UNPACK_IMAGE_HEIGHT),i9=D0.getParameter(y.UNPACK_SKIP_PIXELS),SJ=D0.getParameter(y.UNPACK_SKIP_ROWS),_7=D0.getParameter(y.UNPACK_SKIP_IMAGES);D0.pixelStorei(y.UNPACK_ROW_LENGTH,qJ.width),D0.pixelStorei(y.UNPACK_IMAGE_HEIGHT,qJ.height),D0.pixelStorei(y.UNPACK_SKIP_PIXELS,C0),D0.pixelStorei(y.UNPACK_SKIP_ROWS,u0),D0.pixelStorei(y.UNPACK_SKIP_IMAGES,e0);let T9=k.isDataArrayTexture||k.isData3DTexture,o9=j.isDataArrayTexture||j.isData3DTexture;if(k.isDepthTexture){let WJ=b0.get(k),wJ=b0.get(j),J9=b0.get(WJ.__renderTarget),FJ=b0.get(wJ.__renderTarget);D0.bindFramebuffer(y.READ_FRAMEBUFFER,J9.__webglFramebuffer),D0.bindFramebuffer(y.DRAW_FRAMEBUFFER,FJ.__webglFramebuffer);for(let PJ=0;PJ<k0;PJ++){if(T9)y.framebufferTextureLayer(y.READ_FRAMEBUFFER,y.COLOR_ATTACHMENT0,b0.get(k).__webglTexture,g,e0+PJ),y.framebufferTextureLayer(y.DRAW_FRAMEBUFFER,y.COLOR_ATTACHMENT0,b0.get(j).__webglTexture,q0,MJ+PJ);y.blitFramebuffer(C0,u0,C0+A0,u0+N0,_0,JJ,_0+A0,JJ+N0,y.DEPTH_BUFFER_BIT,y.NEAREST)}D0.bindFramebuffer(y.READ_FRAMEBUFFER,null),D0.bindFramebuffer(y.DRAW_FRAMEBUFFER,null)}else if(g!==0||k.isRenderTargetTexture||b0.has(k)){let WJ=b0.get(k),wJ=b0.get(j);D0.bindFramebuffer(y.READ_FRAMEBUFFER,r),D0.bindFramebuffer(y.DRAW_FRAMEBUFFER,C);for(let J9=0;J9<k0;J9++){if(T9)y.framebufferTextureLayer(y.READ_FRAMEBUFFER,y.COLOR_ATTACHMENT0,WJ.__webglTexture,g,e0+J9);else y.framebufferTexture2D(y.READ_FRAMEBUFFER,y.COLOR_ATTACHMENT0,y.TEXTURE_2D,WJ.__webglTexture,g);if(o9)y.framebufferTextureLayer(y.DRAW_FRAMEBUFFER,y.COLOR_ATTACHMENT0,wJ.__webglTexture,q0,MJ+J9);else y.framebufferTexture2D(y.DRAW_FRAMEBUFFER,y.COLOR_ATTACHMENT0,y.TEXTURE_2D,wJ.__webglTexture,q0);if(g!==0)y.blitFramebuffer(C0,u0,C0+A0,u0+N0,_0,JJ,_0+A0,JJ+N0,y.COLOR_BUFFER_BIT,y.NEAREST);else if(o9)y.copyTexSubImage3D(P0,q0,_0,JJ,MJ+J9,C0,u0,A0,N0);else y.copyTexSubImage2D(P0,q0,_0,JJ,C0,u0,A0,N0)}D0.bindFramebuffer(y.READ_FRAMEBUFFER,null),D0.bindFramebuffer(y.DRAW_FRAMEBUFFER,null)}else if(o9)if(k.isDataTexture||k.isData3DTexture)y.texSubImage3D(P0,q0,_0,JJ,MJ,A0,N0,k0,NJ,TJ,qJ.data);else if(j.isCompressedArrayTexture)y.compressedTexSubImage3D(P0,q0,_0,JJ,MJ,A0,N0,k0,NJ,qJ.data);else y.texSubImage3D(P0,q0,_0,JJ,MJ,A0,N0,k0,NJ,TJ,qJ);else if(k.isDataTexture)y.texSubImage2D(y.TEXTURE_2D,q0,_0,JJ,A0,N0,NJ,TJ,qJ.data);else if(k.isCompressedTexture)y.compressedTexSubImage2D(y.TEXTURE_2D,q0,_0,JJ,qJ.width,qJ.height,NJ,qJ.data);else y.texSubImage2D(y.TEXTURE_2D,q0,_0,JJ,A0,N0,NJ,TJ,qJ);if(D0.pixelStorei(y.UNPACK_ROW_LENGTH,hJ),D0.pixelStorei(y.UNPACK_IMAGE_HEIGHT,KJ),D0.pixelStorei(y.UNPACK_SKIP_PIXELS,i9),D0.pixelStorei(y.UNPACK_SKIP_ROWS,SJ),D0.pixelStorei(y.UNPACK_SKIP_IMAGES,_7),q0===0&&j.generateMipmaps===!0&&j.mipmapsAutoUpdate===!0)y.generateMipmap(P0);D0.unbindTexture()},this.initRenderTarget=function(k){if(b0.get(k).__webglFramebuffer===void 0)l0.setupRenderTarget(k)},this.initTexture=function(k){if(k.isCubeTexture)l0.setTextureCube(k,0);else if(k.isData3DTexture)l0.setTexture3D(k,0);else if(k.isDataArrayTexture||k.isCompressedArrayTexture)l0.setTexture2DArray(k,0);else l0.setTexture2D(k,0);D0.unbindTexture()},this.resetState=function(){c=0,n=0,x=null,D0.reset(),H0.reset()},typeof __THREE_DEVTOOLS__!=="undefined")__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return A$}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(J){this._outputColorSpace=J;let Q=this.getContext();Q.drawingBufferColorSpace=t0._getDrawingBufferColorSpace(J),Q.unpackColorSpace=t0._getUnpackColorSpace()}}
export{TZ as xb,FY as yb,DY as zb,H7 as Ab,yZ as Bb,f8 as Cb,lJ as Db,N9 as Eb,AQ as Fb,vZ as Gb,h8 as Hb,pZ as Ib,dZ as Jb,uZ as Kb,CQ as Lb,WK as Mb,jQ as Nb,GK as Ob,U6 as Pb,NK as Qb,g9 as Rb,EK as Sb,U7 as Tb,rJ as Ub,G6 as Vb,p9 as Wb,K9 as Xb,q9 as Yb,P9 as Zb,kK as _b,N6 as $b,q6 as ac,F6 as bc,nQ as cc,E$ as dc,q$ as ec,F$ as fc,OY as gc,RY as hc,MY as ic,kY as jc,LY as kc,X8 as lc,VK as mc,k$ as nc,VY as oc,BY as pc,pY as qc,X0 as rc,C9 as sc,v as tc,d0 as uc,t0 as vc,BJ as wc,GJ as xc,tJ as yc,s0 as zc,Z9 as Ac,OJ as Bc,w8 as Cc,g0 as Dc,y$ as Ec,jK as Fc,aJ as Gc,mJ as Hc,nJ as Ic,UJ as Jc,xJ as Kc,zJ as Lc,v$ as Mc,f$ as Nc,U9 as Oc,sJ as Pc,U8 as Qc,h$ as Rc,dJ as Sc,yK as Tc,b$ as Uc,b9 as Vc,x$ as Wc,W6 as Xc,vK as Yc,x9 as Zc,hK as _c,g$ as $c,V6 as ad,bK as bd,xK as cd,p$ as dd,gK as ed,m$ as fd,pK as gd,g8 as hd,l$ as id,A6 as jd,d$ as kd,r$ as ld,t$ as md,O7 as nd,e$ as od,JW as pd,nK as qd,sK as rd,iK as sd,w9 as td,WW as ud,oK as vd,aK as wd,rK as xd,tK as yd,N8 as zd,R7 as Ad,M7 as Bd,S6 as Cd,JH as Dd,n9 as Ed,EW as Fd,WH as Gd,ZH as Hd,E8 as Id,KH as Jd,k7 as Kd,pJ as Ld,YH as Md,UH as Nd,y6 as Od,NH as Pd,EH as Qd,qH as Rd,FH as Sd,DH as Td,YJ as Ud,RH as Vd,MH as Wd,kH as Xd,VH as Yd,BH as Zd,zH as _d,o0 as $d,O0 as ae,O9 as be,h6 as ce,nE as de};
