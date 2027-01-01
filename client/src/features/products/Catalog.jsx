import { useEffect, useState } from "react";
import { Link,useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { Empty, Failure, Loading, ProductCard } from "../../components/ui";
export default function Catalog({home=false}){
const [params, setParams] = useSearchParams();
const query = params.toString();
const urlSearch = params.get("search") || "";
const [search, setSearch] = useState(urlSearch);
const [previousUrlSearch, setPreviousUrlSearch] = useState(urlSearch);

// Keep the input synced when the URL changes, including browser navigation.
if (previousUrlSearch !== urlSearch) {
  setPreviousUrlSearch(urlSearch);
  setSearch(urlSearch);
}

// Wait until the user stops typing for 400 ms.
useEffect(() => {
  if (search === urlSearch) return;

  const timeout = setTimeout(() => {
    setParams(prev => {
      const next = new URLSearchParams(prev);
      if (search) next.set("search", search);
      else next.delete("search");
      next.delete("page");
      return next;
    }, { replace: true });
  }, 400);

  return () => clearTimeout(timeout);
}, [search, urlSearch, setParams]);
 const categories=useQuery({queryKey:["categories"],queryFn:()=>api.get("/products/categories").then(r=>r.data.items)});
 const products=useQuery({queryKey:["products",query],queryFn:()=>api.get("/products",{params:Object.fromEntries(params)}).then(r=>r.data)});
 function update(key,value){setParams(prev=>{const p=new URLSearchParams(prev);value?p.set(key,value):p.delete(key);if(key!=="page")p.delete("page");return p;});}
 return <>{home&&<section className="hero"><div><small>CURATED ESSENTIALS</small><h1>Everyday essentials.<br/>Extraordinary simplicity.</h1><p>Discover products for work, home and life.</p><Link className="button" to="/products">Explore the collection →</Link></div><div className="hero-mark">✳</div></section>}
 <section className="section-title"><div><h1>{home?"Featured products":"Shop all products"}</h1><p>Find something you'll use every day.</p></div></section>
 <div className="filters"><label>Search<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search products"/></label>
 <label>Category<select value={params.get("category")||""} onChange={e=>update("category",e.target.value)}><option value="">All</option>{categories.data?.map(c=><option key={c._id} value={c.slug}>{c.name}</option>)}</select></label>
 <label>Sort<select value={params.get("sort")||"newest"} onChange={e=>update("sort",e.target.value)}><option value="newest">Newest</option><option value="price-asc">Price low to high</option><option value="price-desc">Price high to low</option><option value="rating">Top rated</option></select></label>
 <label>Min price ($)<input type="number" min="0" step="1" value={params.has("minPrice")?Number(params.get("minPrice"))/100:""} onChange={e=>update("minPrice",e.target.value===""?"":String(Math.round(Number(e.target.value)*100)))}/></label>
 <label>Max price ($)<input type="number" min="0" step="1" value={params.has("maxPrice")?Number(params.get("maxPrice"))/100:""} onChange={e=>update("maxPrice",e.target.value===""?"":String(Math.round(Number(e.target.value)*100)))}/></label>
 <label>Min rating<select value={params.get("minRating")||""} onChange={e=>update("minRating",e.target.value)}><option value="">Any</option>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>
 <label className="row"><input type="checkbox" checked={params.get("inStock")==="true"} onChange={e=>update("inStock",e.target.checked?"true":"")}/> In stock</label>
 <button className="secondary" onClick={()=>{setSearch("");setParams({});}}>Reset</button></div>
 {products.isPending?<Loading/>:products.isError?<Failure error={products.error} retry={products.refetch}/>:<><p className="muted">{products.data.total} products</p>{products.data.items.length?<div className="grid">{products.data.items.map(p=><ProductCard key={p._id} product={p}/>)}</div>:<Empty text="No products match these filters."/>}
 <div className="pagination"><button disabled={products.data.page<=1} onClick={()=>update("page",String(products.data.page-1))}>Previous</button><span>Page {products.data.page} of {Math.max(1,products.data.pages)}</span><button disabled={products.data.page>=products.data.pages} onClick={()=>update("page",String(products.data.page+1))}>Next</button></div></>}
 </>;
}
