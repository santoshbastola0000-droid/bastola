"use client";
import { FormEvent, useEffect, useRef, useState } from "react";
import { AdminRoomInquiry, type InquiryRoomCache } from "./AdminRoomInquiry";
import { X, MessageCircle, ArrowLeft, Search, Send, Check, CheckCheck } from "lucide-react";
import { privateApi } from "@/http/api/privateApi";
import { officeError } from "@/http/services/office.service";
import type { ChatMessage, MessageConversation } from "@/http/services/message.service";
import { SoundToggle } from "@/components/SiteSoundEffects";
import { playUiSound, playIncomingMessageSound, unlockSounds } from "@/lib/ui-sounds";

// A booking card must come from the server's booking marker, not user-written text.
export function isBookingMessage(message:Pick<ChatMessage,"content"|"mediaStorage">) {
  return message.mediaStorage==="ROOM_BOOKING" && /^नयाँ बुकिङ अनुरोध · (AI Call|Website) · Pending\n/.test(message.content);
}

export function BookingMessage({content}:{content:string}) {
  const lines=content.split("\n");
  // Office bookings use /rooms/availability; /rooms is the current alias.
  // Only exact internal paths with valid room UUIDs become clickable.
  const link=lines.find(line=>/^\/(?:property\/|rooms(?:\/availability)?\?room=)[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(line));
  const contact=lines.find(line=>/^सम्पर्क(?: \(कलमा दिएको\))? – /.test(line));
  const phone=contact?.split(" – ")[1]?.replace(/[ ()-]/g,"");
  return <section className="space-y-2 py-1">
    <div className="font-bold text-slate-900">बुकिङ अनुरोध</div>
    <span className="inline-block rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">{lines[0].split(" · ")[1]} · पुष्टि हुन बाँकी</span>
    <p>{lines.slice(1).filter(line=>line!==link).join("\n")}</p>
    <div className="flex flex-wrap gap-2 font-semibold text-blue-700">
      {link&&<a className="rounded-lg border p-2" href={link}>कोठा हेर्नुहोस्</a>}
      {phone&&/^(?:\+?977)?9[678]\d{8}$/.test(phone)&&<a className="rounded-lg border p-2" href={"tel:"+phone}>फोन गर्नुहोस्</a>}
    </div>
  </section>;
}

function mergeMessages(current:ChatMessage[], incoming:ChatMessage[]) {
  const merged=new Map(current.map(message=>[message.id,message]));
  incoming.forEach(message=>merged.set(message.id,message));
  return [...merged.values()].sort((a,b)=>Date.parse(a.createdAt)-Date.parse(b.createdAt)||a.id.localeCompare(b.id));
}

function initials(name:string) {
  return name.trim().split(/\s+/).slice(0,2).map(part=>part.charAt(0)).join("").toUpperCase()||"C";
}
function messageTime(value?:string|null, includeDate=false) {
  if(!value)return "";
  const d=new Date(value);
  if(!Number.isFinite(d.getTime()))return "";
  return includeDate&&d.toDateString()!==new Date().toDateString()
    ?d.toLocaleDateString(undefined,{month:"short",day:"numeric"})
    :d.toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit"});
}
function UserChatBox({conversation,officialAdminId,onClose,messengerMode=false,draftValue,onDraftChange}: {
  conversation:MessageConversation;officialAdminId:string;onClose:()=>void;messengerMode?:boolean;draftValue?:string;onDraftChange?:(value:string)=>void;
}) {
  const id=conversation.id,name=conversation.otherUser?.name||"Client";
  const [messages,setMessages]=useState<ChatMessage[]>([]);
  const [localDraft,setLocalDraft]=useState(""),[error,setError]=useState("");
  const draft=draftValue??localDraft;
  const setDraft=onDraftChange??setLocalDraft;
  const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
  const [hasOlder,setHasOlder]=useState(false),[loadingOlder,setLoadingOlder]=useState(false);
  const [visible,setVisible]=useState(false);
  const panel=useRef<HTMLElement>(null),scroller=useRef<HTMLDivElement>(null);
  const roomCache=useRef<InquiryRoomCache>(new Map());
  const sending=useRef(false),lastIncoming=useRef<string|null>(null);
  const nearBottom=useRef(true),olderPosition=useRef<{height:number;top:number}|null>(null);

  useEffect(()=>{
    const node=panel.current;if(!node)return;
    if(typeof IntersectionObserver==="undefined"){setVisible(true);return;}
    const observer=new IntersectionObserver(entries=>setVisible(entries.some(entry=>entry.isIntersecting)));
    observer.observe(node);return()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    if(!visible)return;
    let alive=true,inFlight=false;
    async function load(){
      if(inFlight||document.visibilityState==="hidden")return;
      inFlight=true;
      try{
        const r=await privateApi.get("/message/room-admin/conversations/"+encodeURIComponent(id)+"/messages");
        const data:ChatMessage[]=r.data?.data||r.data||[];
        if(!alive)return;
        const incoming=data.filter(message=>message.senderId!==officialAdminId).at(-1)?.id||"";
        if(lastIncoming.current!==null&&incoming&&incoming!==lastIncoming.current)playIncomingMessageSound(incoming);
        if(lastIncoming.current===null)setHasOlder(data.length===50);
        lastIncoming.current=incoming;
        setMessages(current=>mergeMessages(current,data));setError("");
      }catch(e){if(alive)setError(officeError(e));}
      finally{inFlight=false;if(alive)setLoading(false);}
    }
    void load();const timer=window.setInterval(load,4000);
    return()=>{alive=false;window.clearInterval(timer);};
  },[id,officialAdminId,visible]);
  useEffect(()=>{
    const node=scroller.current;if(!node)return;
    if(olderPosition.current){
      node.scrollTop=olderPosition.current.top+node.scrollHeight-olderPosition.current.height;
      olderPosition.current=null;
    }else if(nearBottom.current)node.scrollTop=node.scrollHeight;
  },[messages.length]);

  async function older(){
    if(!messages[0]||loadingOlder)return;setLoadingOlder(true);
    try{
      const r=await privateApi.get("/message/room-admin/conversations/"+encodeURIComponent(id)+"/messages",{params:{beforeId:messages[0].id}});
      const data:ChatMessage[]=r.data?.data||r.data||[];
      setHasOlder(data.length===50);
      if(data.length&&scroller.current)olderPosition.current={height:scroller.current.scrollHeight,top:scroller.current.scrollTop};
      setMessages(current=>mergeMessages(current,data));
    }catch(e){setError(officeError(e));}finally{setLoadingOlder(false);}
  }
  async function send(event:FormEvent){
    event.preventDefault();event.stopPropagation();
    if(!draft.trim()||sending.current)return;
    unlockSounds();sending.current=true;setBusy(true);setError("");
    try{
      const r=await privateApi.post("/message/room-admin/conversations/"+encodeURIComponent(id)+"/messages",{content:draft.trim()});
      const message:ChatMessage=r.data?.data||r.data;
      nearBottom.current=true;setMessages(current=>mergeMessages(current,[message]));
      setDraft("");playUiSound("sent");
    }catch(e){setError(officeError(e));}finally{sending.current=false;setBusy(false);}
  }
  return <section ref={panel} aria-label={"Chat with "+name} data-conversation-id={id} className={messengerMode?"flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-white":"flex min-w-0 flex-col overflow-hidden rounded-xl border border-primary/20 bg-white shadow-sm"}>
    <header className={messengerMode?"flex shrink-0 items-center gap-3 border-b bg-white px-3 py-3 sm:px-5":"flex items-center justify-between gap-2 border-b bg-primary/5 px-3 py-2"}>
      {messengerMode&&<>
        <button type="button" disabled={busy||loadingOlder} onClick={onClose} aria-label="Back to chats" className="rounded-full p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-50"><ArrowLeft className="h-5 w-5" aria-hidden="true"/></button>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 font-bold text-primary">{initials(name)}</span>
      </>}
      <div className="min-w-0 flex-1"><h3 className="truncate text-sm font-bold">{name}</h3>{!messengerMode&&<p className="text-[10px] text-slate-500">Room Khoj · Private chat</p>}</div>
      {!messengerMode&&<button type="button" disabled={busy||loadingOlder} onClick={onClose} aria-label={"Close chat with "+name} className="rounded-full p-1.5 hover:bg-primary/10 disabled:opacity-50"><X className="h-4 w-4" aria-hidden="true"/></button>}
    </header>
    <div ref={scroller} onScroll={event=>{const node=event.currentTarget;nearBottom.current=node.scrollHeight-node.scrollTop-node.clientHeight<80;}} className={messengerMode?"min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-100 px-3 py-4 sm:px-6":"h-64 space-y-2 overflow-y-auto bg-slate-50 p-3"}>
      {loading&&<p role="status" className="text-xs text-slate-500">Loading messages…</p>}
      {hasOlder&&<button type="button" disabled={loadingOlder} onClick={()=>void older()} className="mx-auto block rounded-lg border bg-white px-2 py-1 text-[11px]">{loadingOlder?"Loading…":"Load older messages"}</button>}
      {messages.map((message,index)=>{
        const mine=message.senderId===officialAdminId;
        const day=new Date(message.createdAt).toDateString();
        const showDay=messengerMode&&(index===0||new Date(messages[index-1].createdAt).toDateString()!==day);
        return <div key={message.id}>
          {showDay&&<div className="mb-3 flex justify-center"><span className="rounded-full bg-white px-3 py-1 text-[11px] text-slate-500 shadow-sm">{day===new Date().toDateString()?"Today":new Date(message.createdAt).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})}</span></div>}
          <div className={"flex "+(mine?"justify-end":"justify-start")}>
            <div className={messengerMode?("max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm leading-5 shadow-sm sm:max-w-[76%] "+(mine?"rounded-br-sm bg-primary/10 text-slate-900":"rounded-bl-sm bg-white text-slate-900")):("max-w-[90%] whitespace-pre-wrap break-words rounded-xl px-3 py-2 text-xs "+(mine?"bg-primary text-primary-foreground":"border bg-white text-slate-900"))}>
              {!mine&&message.content?isBookingMessage(message)?<BookingMessage content={message.content}/>:<AdminRoomInquiry content={message.content} cache={roomCache.current}/>:message.content||"["+message.type+"]"}
              {messengerMode&&<div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-500"><span>{messageTime(message.createdAt)}</span>{mine&&(message.seenAt?<CheckCheck className="h-3.5 w-3.5 text-primary" aria-label="Read"/>:message.deliveredAt?<CheckCheck className="h-3.5 w-3.5" aria-label="Delivered"/>:<Check className="h-3.5 w-3.5" aria-label="Sent"/>)}</div>}
            </div>
          </div>
        </div>;
      })}
      {!loading&&!messages.length&&<p className="text-xs text-slate-500">No messages yet.</p>}
    </div>
    {error&&<p role="alert" className="break-words bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
    <form onSubmit={send} className={messengerMode?"flex shrink-0 items-end gap-2 border-t bg-white p-3 sm:px-5":"flex items-end gap-2 border-t p-2"}>
      <textarea aria-label={"Reply to "+name} disabled={busy} maxLength={5000} required rows={messengerMode?1:2} value={draft} onChange={event=>setDraft(event.target.value)} placeholder={messengerMode?"Type a message…":"Message "+name+"…"} className={messengerMode?"min-w-0 flex-1 resize-none rounded-2xl border bg-slate-50 px-4 py-3 text-[16px] leading-5 outline-none focus:border-primary sm:text-sm":"min-w-0 flex-1 resize-y rounded-lg border p-2 text-[16px] leading-5 sm:text-xs"} onKeyDown={event=>{if(messengerMode&&event.key==="Enter"&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();if(!busy&&draft.trim())event.currentTarget.form?.requestSubmit();}}}/>
      <button type="submit" aria-label="Send message" disabled={busy||!draft.trim()} className={messengerMode?"flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-50":"rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"}>{messengerMode?<Send className="h-5 w-5" aria-hidden="true"/>:busy?"Sending…":"Send"}</button>
    </form>
  </section>;
}

type AgentBooking = Pick<ChatMessage,"id"|"content"|"createdAt"|"conversationId"|"seenAt">;

function AgentBookings({onChat}:{onChat:(id:string)=>void}) {
  const [items,setItems]=useState<AgentBooking[]|null>(null);
  const [error,setError]=useState("");
  const [query,setQuery]=useState("");
  useEffect(()=>{
    let alive=true,busy=false;
    async function refresh(){
      if(busy||document.hidden)return;
      busy=true;
      try {
        const r=await privateApi.get("/message/room-admin/bookings");
        const data=r.data?.data??r.data;
        if(alive){setItems(data.bookings);setError("");}
      }catch(e){if(alive)setError(officeError(e));}
      finally{busy=false;}
    }
    void refresh();
    const timer=window.setInterval(refresh,10000);
    return ()=>{alive=false;window.clearInterval(timer)};
  },[]);
  const list=items?.filter(item=>item.content?.toLowerCase().includes(query.trim().toLowerCase()));
  return <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50 p-3">
    <label className="block text-xs font-semibold text-slate-600">पछिल्ला १०० बुकिङ अनुरोध
      <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="नाम, फोन वा कोठा खोज्नुहोस्" className="mt-2 block w-full rounded-xl border bg-white p-3 text-base font-normal"/>
    </label>
    {error&&<p role="alert" className="py-3 text-red-700">{error}</p>}
    {!error&&!list?.length&&<p role="status" className="p-6 text-center text-sm">{items===null?"लोड हुँदैछ…":query?"मिल्ने अनुरोध भेटिएन।":"अहिलेसम्म बुकिङ अनुरोध छैन।"}</p>}
    <div className="mt-3 grid gap-3 md:grid-cols-2">
      {list?.map(item=><article key={item.id} className="min-w-0 whitespace-pre-wrap break-words rounded-xl border bg-white p-4 text-sm shadow-sm">
        <div className="flex justify-between text-xs text-slate-500"><time>{messageTime(item.createdAt,true)}</time>{!item.seenAt&&<strong className="text-primary">नयाँ</strong>}</div>
        <BookingMessage content={item.content||""}/>
        <button type="button" className="mt-2 w-full rounded-lg bg-primary py-2.5 font-semibold text-primary-foreground" onClick={()=>onChat(item.conversationId)}>च्याट खोल्नुहोस्</button>
      </article>)}
    </div>
  </div>;
}

export function RoomAdminInbox({ messengerMode = false }: { messengerMode?: boolean }) {
  const [bookings,setBookings]=useState(false);
  const [conversations,setConversations]=useState<MessageConversation[]>([]);
  const [officialAdminId,setOfficialAdminId]=useState("");
  const [openIds,setOpenIds]=useState<string[]>([]);
  const [selectedId,setSelectedId]=useState<string|null>(null);
  const [search,setSearch]=useState("");
  const [drafts,setDrafts]=useState<Record<string,string>>({});
  const [error,setError]=useState(""),[loading,setLoading]=useState(true);
  // A dismissed chat opens again only when another incoming message arrives.
  const seenIncoming=useRef(new Map<string,string>()),hasLoaded=useRef(false);
  useEffect(()=>{
    let alive=true,inFlight=false;
    async function load(){
      if(inFlight||document.visibilityState==="hidden")return;
      inFlight=true;
      try{
        const r=await privateApi.get("/message/room-admin/inbox"),data=r.data?.data||r.data;
        if(!alive)return;
        const list:MessageConversation[]=data.conversations||[],newChats:string[]=[];
        for(const conversation of list){
          const last=conversation.lastMessage;
          if(last&&last.senderId!==data.officialAdminId){
            const previous=seenIncoming.current.get(conversation.id);
            if(last.id!==previous){
              if(Number(conversation.unreadCount)>0)newChats.push(conversation.id);
              if(previous!==undefined||hasLoaded.current)playIncomingMessageSound(last.id);
              seenIncoming.current.set(conversation.id,last.id);
            }
          }
        }
        hasLoaded.current=true;
        setOfficialAdminId(data.officialAdminId);setConversations(list);setError("");
        if(!messengerMode&&newChats.length)setOpenIds(current=>[...new Set([...current,...newChats])]);
      }catch(e){if(alive)setError(officeError(e));}finally{inFlight=false;if(alive)setLoading(false);}
    }
    void load();const timer=window.setInterval(load,5000);
    return()=>{alive=false;window.clearInterval(timer);};
  },[messengerMode]);
  const openChats=openIds.map(id=>conversations.find(conversation=>conversation.id===id)).filter((conversation):conversation is MessageConversation=>Boolean(conversation));
  const selectedConversation=conversations.find(conversation=>conversation.id===selectedId);
  const query=search.trim().toLocaleLowerCase();
  const filtered=conversations.filter(conversation=>!query||`${conversation.otherUser?.name||"Client"} ${conversation.lastMessage?.content||""}`.toLocaleLowerCase().includes(query));
  if(messengerMode)return <section aria-label="Agent inbox" className="flex h-full min-h-0 min-w-0 flex-col">
    {error&&<p role="alert" className="shrink-0 break-words border-b bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    <div className="flex shrink-0 gap-2 border-b bg-white p-2">
      {["Chats","Bookings"].map((label,i)=><button key={label} type="button" aria-pressed={bookings===(i===1)} onClick={()=>{setSelectedId(null);setBookings(i===1)}} className={"flex-1 rounded-lg px-3 py-2 text-sm font-semibold "+(bookings===(i===1)?"bg-primary text-primary-foreground":"bg-slate-100 text-slate-700")}>{label}</button>)}
    </div>
    {bookings?<AgentBookings onChat={id=>{setSelectedId(id);setBookings(false)}}/>:<div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[minmax(255px,330px)_minmax(0,1fr)]">
      <aside aria-label="Customer conversations" className={(selectedConversation?"hidden md:flex":"flex")+" min-h-0 min-w-0 flex-col border-r bg-white"}>
        <div className="shrink-0 border-b px-3 py-3">
          <div className="mb-3 flex items-center justify-between gap-2"><h3 className="font-bold text-slate-900">Chats</h3><SoundToggle/></div>
          <label className="flex items-center gap-2 rounded-xl border bg-slate-50 px-3 py-2 text-slate-500"><Search className="h-4 w-4 shrink-0" aria-hidden="true"/><input aria-label="Search chats" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search chats" className="min-w-0 flex-1 bg-transparent text-[16px] text-slate-900 outline-none sm:text-sm"/>{search&&<button type="button" aria-label="Clear search" onClick={()=>setSearch("")}><X className="h-4 w-4"/></button>}</label>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {loading?<p className="p-4 text-sm text-slate-500">Loading chats…</p>:!filtered.length?<p className="p-4 text-sm text-slate-500">{search?"No matching chats.":"No chats yet."}</p>:filtered.map(conversation=>{
            const customerName=conversation.otherUser?.name||"Client";
            const selected=selectedId===conversation.id;
            const unread=Number(conversation.unreadCount)||0;
            return <button key={conversation.id} type="button" aria-label={"Open chat with "+customerName} aria-pressed={selected} onClick={()=>setSelectedId(conversation.id)} className={"flex w-full min-w-0 items-center gap-3 border-b border-slate-100 px-3 py-3 text-left transition-colors "+(selected?"border-l-4 border-l-primary bg-primary/5":"hover:bg-slate-50")}>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">{initials(customerName)}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-slate-900">{customerName}</span><span className={"mt-1 block truncate text-xs "+(unread?"font-medium text-slate-700":"text-slate-500")}>{conversation.lastMessage?.senderId===officialAdminId?"You: ":""}{conversation.lastMessage?.content||"Open conversation"}</span></span>
              <span className="flex shrink-0 flex-col items-end gap-1 text-[11px] text-slate-500">{messageTime(conversation.lastMessageAt,true)}{unread>0&&<span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">{unread}<span className="sr-only"> unread</span></span>}</span>
            </button>;
          })}
        </div>
      </aside>
      <div className={(selectedConversation?"flex":"hidden md:flex")+" min-h-0 min-w-0 flex-col bg-slate-100"}>
        {selectedConversation?<UserChatBox key={selectedConversation.id} conversation={selectedConversation} officialAdminId={officialAdminId} onClose={()=>setSelectedId(null)} messengerMode draftValue={drafts[selectedConversation.id]||""} onDraftChange={value=>setDrafts(current=>({...current,[selectedConversation.id]:value}))}/>:<div className="flex min-h-0 flex-1 flex-col items-center justify-center p-8 text-center"><div className="mb-4 rounded-full bg-white p-5 text-primary shadow-sm"><MessageCircle className="h-10 w-10" aria-hidden="true"/></div><h3 className="font-bold text-slate-800">RoomKhoj Agent</h3><p className="mt-1 text-sm text-slate-500">Select a chat to start.</p></div>}
      </div>
    </div>}
  </section>;
  return <section className="space-y-3">

      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-bold">Room Khoj chatbox</h2><p className="text-xs text-slate-500">Admin only · हरेक user को छुट्टै chat र reply</p></div><SoundToggle/></div>
      {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div aria-label="Customer conversations" className="flex max-h-44 flex-wrap gap-2 overflow-y-auto rounded-xl border bg-white p-2">
        {loading?<p className="p-2 text-xs">Loading chats…</p>:!conversations.length?<p className="p-2 text-xs text-slate-500">No room chats yet.</p>:conversations.map(conversation=><button key={conversation.id} type="button" aria-pressed={openIds.includes(conversation.id)} onClick={()=>setOpenIds(current=>current.includes(conversation.id)?current:[...current,conversation.id])} className={"flex min-w-0 max-w-56 items-center gap-2 rounded-lg border px-3 py-2 text-left "+(openIds.includes(conversation.id)?"border-primary/30 bg-primary/10":"hover:bg-slate-50")}>
          <MessageCircle className="h-4 w-4 shrink-0 text-primary" aria-hidden="true"/><span className="min-w-0"><span className="block truncate text-xs font-bold">{conversation.otherUser?.name||"Client"}</span><span className="block truncate text-[10px] text-slate-500">{conversation.lastMessage?.content||"Open conversation"}</span></span>
          {Number(conversation.unreadCount)>0&&<span className="rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">{conversation.unreadCount}<span className="sr-only"> unread</span></span>}
        </button>)}
      </div>
      {openChats.length?<div className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-3">{openChats.map(conversation=><UserChatBox key={conversation.id} conversation={conversation} officialAdminId={officialAdminId} onClose={()=>setOpenIds(current=>current.filter(id=>id!==conversation.id))}/>)}</div>:<p className="rounded-xl border border-dashed p-6 text-center text-xs text-slate-500">User छानेर chat खोल्नुहोस्। नयाँ unread message आउँदा छुट्टै box खुल्छ।</p>}
  </section>;
}
