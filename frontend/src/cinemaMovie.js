const sourceError="Use a YouTube or Vimeo video link or iframe, a direct HTTPS video file, or a local /movies/ file.";

// Only extract the source. User-supplied markup is never inserted into the page.
export function normalizeMovieSource(input){
  if(typeof input!=="string" || input.length>6000)throw new Error(sourceError);
  const text=input.trim();
  const frame=/^<iframe\b[^>]*?\s+src\s*=\s*(["'])([^"']+)\1[^>]*>(?:\s*<\/iframe\s*>)?$/i.exec(text);
  const raw=(frame?frame[2]:text).replace(/&amp;/gi,"&").trim();
  if(!raw || raw.includes("\\") || raw.length>2000)throw new Error(sourceError);
  const local=raw.startsWith("/") && !raw.startsWith("//");
  let u;
  try{u=new URL(raw,"https://cinema.invalid");}catch{throw new Error(sourceError);}
  if(!local && !/^https:\/\//i.test(raw) || u.username || u.password)throw new Error(sourceError);
  const parts=u.pathname.split("/").filter(Boolean),host=u.hostname;
  const youtube=["youtube.com","www.youtube.com","m.youtube.com","www.youtube-nocookie.com","youtube-nocookie.com","youtu.be"].includes(host);
  if(youtube){
    const id=host==="youtu.be"?parts[0]:parts[0]==="watch"?u.searchParams.get("v"):["embed","shorts","live"].includes(parts[0])?parts[1]:"";
    if(!/^[\w-]{11}$/.test(id??""))throw new Error("Choose a single YouTube video.");
    return {url:"https://www.youtube-nocookie.com/embed/"+id,kind:"embed"};
  }
  if(["vimeo.com","www.vimeo.com","player.vimeo.com"].includes(host)){
    const id=parts[0]==="video"?parts[1]:parts[0];
    if(!/^\d+$/.test(id??""))throw new Error("Choose a single Vimeo video.");
    const hash=u.searchParams.get("h") || (parts[0]===id?parts[1]:"");
    return {url:"https://player.vimeo.com/video/"+id+(hash?"?h="+encodeURIComponent(hash):""),kind:"embed"};
  }
  if(frame || (!local && /^https:\/\/cinema\.invalid/i.test(raw)))throw new Error(sourceError);
  return {url:local?u.pathname+u.search:u.href,kind:"video"};
}
