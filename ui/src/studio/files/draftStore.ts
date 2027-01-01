import {toasts} from "../../components/toastStore";
import {anotherDraftPending,holdDraft} from "../../updateLock";
import {blank,type Layout} from "../layout";
import {checkProjectSize,decode,encode,STORAGE_KEY} from "../project";
import {update,type Commit,type Snapshot} from "./draft";
import {Kept,KEPT_KEY,type Origin} from "./kept";
import {localBlueprint} from "./resources";
import {decodeFile,InvalidBlueprint} from "./read";

const path="/api/studio/draft", headers={"Content-Type":"application/x-map2lap-draft"};
const receipt="map2lap.studio.writing.v1", warning="studio-storage";
interface Receipt {revision:string; base:string|null; writing?:string; preserve?:boolean}
interface Draft extends Snapshot {plan:Layout; origin:Origin; failed?:boolean; migrate?:boolean}
const valid=(s:unknown):s is string=>typeof s==="string" && /^[a-f0-9]{32}$/.test(s);
const unreadable=(revision:string):Draft=>({plan:blank(),origin:Kept.read(null),revision,failed:true,preserve:true});

async function disk():Promise<Draft|null> {
  const response=await fetch(path,{headers,cache:"no-store"});
  if (response.status===204) return null;
  if (response.status===422) {
    const body=await response.json();
    if (valid(body.unreadable)) return unreadable(body.unreadable);
  }
  if (!response.ok) throw new Error();
  const {revision,origin}=JSON.parse(response.headers.get("X-Studio-Draft")!) as Draft;
  if (!valid(revision)) throw new Error();
  checkProjectSize(Number(response.headers.get("Content-Length")));
  // A dropped connection says nothing about the health of the stored draft.
  const file=await response.blob();
  try { return {plan:await decodeFile(file),origin:Kept.read(JSON.stringify(origin)),revision}; }
  catch (error) {
    if (error instanceof InvalidBlueprint) return unreadable(revision);
    throw error;
  }
}

/** The server knows the latest committed revision. During a reload an upload can still be
 * in transit. Replay the browser's pending drawing only on the revision it was editing. */
async function restore():Promise<Draft> {
  let saved:Draft|null=null, failed=false;
  try { saved=await disk(); } catch { failed=true; }
  const revision=saved?.revision ?? null;
  try {
    const text=localStorage.getItem(STORAGE_KEY), stamp=localStorage.getItem(receipt);
    const pending=JSON.parse(stamp ?? "null") as Receipt|null;
    if (text && (failed || (!pending && !saved) || saved?.preserve && pending?.revision===revision || pending && pending.revision!==revision &&
        (pending.base===revision || pending.writing===revision))) {
      const plan=decode(text), origin=Kept.read(localStorage.getItem(KEPT_KEY));
      if (!saved?.preserve) {
        // A tab can see the new layout before its receipt. A live writer owns even that partial copy.
        if (await anotherDraftPending())
          return {plan,origin,revision:valid(pending?.revision) ? pending.revision : revision,failed};
        // The writer may have finished while the lock query was queued. Never replay a superseded copy.
        if (stamp!==localStorage.getItem(receipt) || text!==localStorage.getItem(STORAGE_KEY)) return restore();
      }
      return {plan,origin,revision:failed ? pending?.base ?? null : revision,
        failed:failed || saved?.failed,preserve:saved?.preserve || pending?.preserve,migrate:!saved?.preserve};
    }
  } catch { failed=!saved; }
  return saved ?? {plan:blank(),origin:Kept.read(null),revision,failed};
}

let opening:Promise<DraftStore>|undefined;
/** Begin the read beside the model packs. Cache the store rather than the first blueprint,
 * so replacing a large drawing and expiring its undo step can release its survey. */
export const openDraft=()=>opening ??= restore().then(async initial=>{
  const linked="land" in initial.plan || "source" in initial.plan;
  try {
    let missingGround=false;
    const plan=await localBlueprint(initial.plan,undefined,()=>{ missingGround=true; });
    return new DraftStore(initial,plan,missingGround,linked);
  }
  // An inaccessible pack does not make the saved drawing unreadable.
  catch (error) {
    return new DraftStore(initial,linked ? blank() : initial.plan,false,linked,(error as Error).message);
  }
});

/** Compare blueprint fields after a conflicting write, including the save binding. Avoid
 * constructing two complete files just to compare a large array of survey blocks. Pure. */
function same(a:unknown,b:unknown):boolean {
  if (a===b) return true;
  if (!a || !b || typeof a!=="object" || typeof b!=="object") return false;
  if (Array.isArray(a) || Array.isArray(b))
    return Array.isArray(a) && Array.isArray(b) && a.length===b.length && a.every((v,i)=>same(v,b[i]));
  const left=a as Record<string,unknown>, right=b as Record<string,unknown>;
  return Object.keys(left).every(k=>same(left[k],right[k])) && Object.keys(right).every(k=>k in left || right[k]===undefined);
}

/** A small recovery copy can survive an immediate reload even while offline. Avoid encoding the
 * survey, long brush histories or whole forests on every keystroke. Large drafts go straight to disk. */
function small(plan:Layout) {
  return !plan.heightMap && (plan.strokes ?? []).reduce((n,s)=>n+(s.kind==="free" ? s.spots.length : 1),0)<2000 &&
    (plan.objects?.rows.length ?? 0)<1000 && (plan.cleared?.length ?? 0)<4000 &&
    Object.keys(plan.sculpt?.tiles ?? {}).length<8 && (plan.ground ?? []).reduce((n,s)=>n+s.path.length,0)<4000 &&
    plan.nodes.reduce((n,k)=>n+(k.curve.kind==="band" ? k.curve.rows.length : 1),0)<2000;
}

/** One active upload and only the latest following edit. Advance the base only on acknowledgement,
 * including a retry after the answer was lost. A stale page may never replace another window's draft. */
class DraftStore {
  readonly failed:boolean;
  readonly missingGround:boolean;
  readonly resourceError?:string;
  plan:Layout;
  private saved:Snapshot;
  private migrate:boolean;
  private note:string;
  private waiting?:Commit;
  private writing?:Commit;
  private keep?:Commit;
  private active=false;
  private hold?:ReturnType<typeof holdDraft>;
  private mirrored=false;
  private blocked=false;

  constructor(initial:Draft,plan:Layout,missingGround:boolean,linked:boolean,resourceError?:string) {
    const unresolved=linked && resourceError!==undefined;
    this.plan=plan;
    this.missingGround=missingGround;
    this.resourceError=resourceError;
    this.failed=!!initial.failed;
    // Store a completed conversion once. An unresolved link stays intact until a new edit.
    this.migrate=!unresolved && (linked || !!initial.migrate);
    // Keep the original file untouched until the first edit. Then diff against the actual disk row.
    this.saved={revision:initial.revision,preserve:initial.preserve,plan:initial.revision && !this.migrate ? initial.plan : undefined};
    this.note=JSON.stringify(unresolved ? Kept.read(null) : initial.origin);
    if (linked) {
      // Upload the browser's only copy before the large replacement can clear its storage.
      // The disk's ordinary recovery mechanism archives the original at replacement time.
      if (initial.migrate) this.keep={plan:initial.plan,note:JSON.stringify(initial.origin),revision:crypto.randomUUID().replaceAll("-","")};
      else if (initial.revision) this.saved.preserve=true;
    }
  }

  get origin() { return Kept.read(this.note); }

  private backup({plan,revision,note}:Commit) {
    if (this.keep) return false;
    try {
      localStorage.removeItem(KEPT_KEY);
      localStorage.removeItem(receipt);
      if (!small(plan)) {
        localStorage.removeItem(STORAGE_KEY);
        return false;
      }
      localStorage.setItem(STORAGE_KEY,encode(plan));
      localStorage.setItem(KEPT_KEY,note);
      localStorage.setItem(receipt,JSON.stringify({revision,base:this.saved.revision,writing:this.writing?.revision,preserve:this.saved.preserve} satisfies Receipt));
      return true;
    } catch { return false; }
  }

  private acknowledge(sent:string,revision=sent) {
    try {
      const current=JSON.parse(localStorage.getItem(receipt) ?? "null") as Receipt|null;
      if (current?.revision===sent) localStorage.setItem(receipt,JSON.stringify({revision,base:revision} satisfies Receipt));
    } catch { /* The full drawing is already on disk. */ }
  }

  commit(plan:Layout,note:string) {
    if (!this.migrate && this.plan===plan && this.note===note) return;
    this.migrate=false;
    this.plan=plan;
    this.note=note;
    this.waiting={plan,note,revision:crypto.randomUUID().replaceAll("-","")};
    // Announce the write before the first change another tab can see, including a partial backup.
    this.hold??=holdDraft();
    this.mirrored=!this.blocked && this.backup(this.waiting);
    void this.flush();
  }

  /** A delayed Save may finish after the author already opened a different blueprint. */
  remember(plan:Layout,note:string) {
    if (this.plan===plan) this.commit(plan,note);
  }

  /** A second page can finish the same edit. Only a genuinely different draft needs a choice.
   * Keep the newest local edit and bind any explicit replacement to the revision just seen. */
  private async conflict(current:Commit) {
    const other=await disk(), revision=other?.revision ?? null;
    for (const candidate of [this.waiting,current]) {
      if (!candidate || !other || other.failed || !same(other.origin,Kept.read(candidate.note)) || !same(other.plan,candidate.plan)) continue;
      this.acknowledge(candidate.revision,revision!);
      this.saved={plan:candidate.plan,revision,preserve:candidate===this.keep};
      if (candidate===this.keep) this.keep=undefined;
      if (candidate===this.waiting) this.waiting=undefined;
      this.writing=undefined;
      return;
    }
    this.waiting??=current;
    this.writing=undefined;
    this.blocked=true;
    toasts.post({id:warning,title:"Draft changed in another window",tone:"warning",dismissible:false,
      message:revision ? "Keep both to save the other draft in the library folder and continue autosaving here."
        : "The previous draft is gone. Resume autosaving this drawing here.",
      action:{label:revision ? "Keep both" : "Resume autosave",run:()=>{
        if (!this.blocked || !this.waiting) return;
        toasts.remove(warning);
        this.saved={revision,preserve:!!revision};
        this.blocked=false;
        this.mirrored=this.backup(this.waiting);
        void this.flush();
      }}});
  }

  private async flush() {
    if (this.active || this.blocked || !this.hold || !(this.writing || this.waiting)) return;
    this.active=true;
    try {
      await this.hold.ready;
      while (this.writing || this.waiting) {
        if (!this.writing) {
          this.writing=this.keep ?? this.waiting!;
          if (!this.keep) this.waiting=undefined;
        }
        const current:Commit=this.writing;
        const body=await update(current,this.saved);
        // Keep small patches alive when the page is reloaded. Fetch limits inflight
        // keepalive bodies to 64 KiB, shared with the other requests on the page.
        const response=await fetch(path,{method:"POST",headers,body,keepalive:body.size<=32*1024});
        if (response.status===409) {
          await this.conflict(current);
          if (this.blocked) return;
          continue;
        }
        if (!response.ok) {
          const {error}=await response.json().catch(()=>({})) as {error?:string};
          throw new Error(error ?? "Map2Lap could not save the draft.");
        }
        const reply=await response.json();
        if (reply.revision!==current.revision) throw new Error("Missing draft confirmation.");
        if (reply.backup) toasts.post({id:"studio-draft-backup",title:"Previous draft kept",tone:"warning",message:"Backup saved in "+reply.backup});
        this.saved=current;
        if (current===this.keep) {
          this.saved.preserve=true;
          this.keep=undefined;
        }
        this.acknowledge(current.revision);
        this.writing=undefined;
      }
      toasts.remove(warning);
    } catch (error) {
      const message=error instanceof TypeError ? "Map2Lap is unreachable." : (error as Error).message;
      toasts.post({id:warning,title:"Draft not saved on disk",tone:"warning",message:message+" Use Save blueprint or download a copy before leaving.",
        action:{label:"Retry",run:()=>void this.flush()}});
    } finally {
      this.active=false;
      if (!this.waiting && !this.writing) {
        this.hold?.release();
        this.hold=undefined;
      }
    }
  }

  listen() {
    const reconnect=()=>void this.flush();
    const leaving=(event:BeforeUnloadEvent)=>{
      if ((this.blocked || !this.mirrored) && (this.waiting || this.writing)) event.preventDefault();
    };
    window.addEventListener("online",reconnect);
    window.addEventListener("beforeunload",leaving);
    return ()=>{
      window.removeEventListener("online",reconnect);
      window.removeEventListener("beforeunload",leaving);
    };
  }
}
