import React,{useEffect,useRef,useState} from "react";
import {normalizeMovieSource} from "./cinemaMovie.js";

const libraryKey="meridian.movie-library.v1";
function readMovies(){
  const data=JSON.parse(localStorage.getItem(libraryKey)||"[]");
  return Array.isArray(data)?data.filter(m=>m && typeof m.id==="string" && typeof m.url==="string" && typeof m.title==="string"):[];
}

export default function CinemaLibrary({room,screen,action}){
  const [movies,setMovies]=useState(()=>{try{return readMovies();}catch{return [];}}),
    [editing,setEditing]=useState(null),[title,setTitle]=useState(""),[source,setSource]=useState(""),[message,setMessage]=useState("");
  const form=useRef(null),titleInput=useRef(null);
  useEffect(()=>{
    function sync(event){if(event.key===libraryKey || event.key===null){try{setMovies(readMovies());}catch{setMessage("The saved movie list could not be read.");}}}
    window.addEventListener("storage",sync);return ()=>window.removeEventListener("storage",sync);
  },[]);
  function update(transform){
    try{const items=transform(readMovies());localStorage.setItem(libraryKey,JSON.stringify(items));setMovies(items);return true;}
    catch{setMessage("Could not save the library on this browser. Check that site storage is available.");return false;}
  }
  function reset(){setEditing(null);setTitle("");setSource("");form.current.open=false;}
  function save(event){
    event.preventDefault();
    const name=title.trim();
    if(!name){setMessage("Enter a movie title.");titleInput.current.focus();return;}
    let film;
    try{film=normalizeMovieSource(source.trim());}catch(error){setMessage(error.message);return;}
    const id=editing??crypto.randomUUID?.()??String(Date.now());
    const item={...film,id,title:name};
    if(update(items=>items.some(m=>m.id===id)?items.map(m=>m.id===id?item:m):[...items,item])){
      setMessage(name+" saved to this browser.");reset();
    }
  }
  function edit(item){
    setEditing(item.id);setTitle(item.title);setSource(item.url);setMessage("");
    form.current.open=true;titleInput.current.focus();
  }
  return <details className="cinema-library"><summary>Movie library</summary>
    <ul>{movies.map(m=><li key={m.id}><strong>{m.title}</strong>
      <div className="cinema-buttons">
        <button onClick={()=>action({type:"load",url:m.url,kind:m.kind,title:m.title})}>Play on {room>=3?"Wall "+(room===3?"A":"B"):"Screen "+(room+1)}</button>
        <button aria-label={"Edit "+m.title} onClick={()=>edit(m)}>Edit</button>
        <button aria-label={"Remove "+m.title} onClick={()=>{if(update(items=>items.filter(item=>item.id!==m.id))){if(editing===m.id)reset();setMessage(m.title+" removed.");}}}>Remove</button>
      </div></li>)}</ul>
    <details ref={form}><summary>{editing?"Edit saved movie":"Add a movie"}</summary>
      <form onSubmit={save}><label>Movie title<input ref={titleInput} value={title} onChange={e=>setTitle(e.target.value)} maxLength={120} required/></label>
        <label>Video link or iframe code<textarea rows={2} value={source} onChange={e=>setSource(e.target.value)} required/></label>
        <small>YouTube, Vimeo, or a direct video file.</small>
        <div className="cinema-buttons"><button type="submit">Save movie</button>
        <button type="button" onClick={reset}>Cancel</button></div>
      </form>
    </details>
    {screen?.url && <button onClick={()=>action({type:"load",url:""})}>Restore original short</button>}
    {message && <small role="status">{message}</small>}
  </details>;
}
