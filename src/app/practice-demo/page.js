'use client'

import { useState } from 'react'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'

const questions = [
 {q:'Which is the largest planet in our Solar System?', options:['Earth','Jupiter','Mars','Venus'], answer:1, explain:'Jupiter is the largest planet in our Solar System.'},
 {q:'What is 15% of 200?', options:['15','20','30','35'], answer:2, explain:'200 × 15 / 100 = 30.'},
 {q:'Which part of the Constitution deals with Fundamental Rights?', options:['Part I','Part II','Part III','Part IV'], answer:2, explain:'Fundamental Rights are covered in Part III.'},
]
export default function PracticeDemoPage() {
 const [index,setIndex]=useState(0), [answers,setAnswers]=useState({}), [done,setDone]=useState(false)
 const question=questions[index]
 const score=questions.filter((q,i)=>answers[i]===q.answer).length
 return <div className="page-wrapper"><Navbar /><main style={{flex:1,maxWidth:760,width:'100%',margin:'0 auto',padding:'24px 16px'}}>
  <div style={{background:'#FFF1E6',color:'#8a3b05',padding:'9px 12px',borderRadius:9,fontSize:'.8rem',fontWeight:700,marginBottom:16}}>DEMO PRACTICE · Sample questions only, not an official paper</div>
  <h1 style={{color:'#26075F',fontSize:'1.4rem',fontWeight:900}}>Practice Test</h1>
  {!done ? <section style={{background:'#fff',border:'1px solid #DFE5F2',borderRadius:14,padding:18,marginTop:16}}>
   <p style={{color:'#64748b',fontSize:'.82rem'}}>Question {index+1} of {questions.length}</p><h2 style={{color:'#26075F',fontSize:'1.05rem',margin:'12px 0'}}>{question.q}</h2>
   <div style={{display:'grid',gap:9}}>{question.options.map((option,i)=><button key={option} onClick={()=>setAnswers(p=>({...p,[index]:i}))} style={{textAlign:'left',padding:12,borderRadius:9,border:answers[index]===i?'2px solid #1a3c8f':'1px solid #DFE5F2',background:answers[index]===i?'#EAF0FF':'white',color:'#1e293b'}}>{String.fromCharCode(65+i)}. {option}</button>)}</div>
   <div style={{display:'flex',justifyContent:'space-between',marginTop:18,gap:8}}><button disabled={index===0} onClick={()=>setIndex(i=>i-1)} className="btn-primary">Previous</button>{index<questions.length-1?<button onClick={()=>setIndex(i=>i+1)} className="btn-primary">Next</button>:<button onClick={()=>setDone(true)} className="btn-secondary">Submit Test</button>}</div>
  </section> : <section style={{background:'#fff',border:'1px solid #DFE5F2',borderRadius:14,padding:20,marginTop:16}}><h2 style={{color:'#26075F'}}>Demo Result</h2><p style={{fontSize:'1.5rem',fontWeight:900,margin:'10px 0'}}>{score}/{questions.length}</p>{questions.map((q,i)=><div key={i} style={{padding:'12px 0',borderTop:'1px solid #DFE5F2'}}><strong>{q.q}</strong><p style={{color:'#166534',fontSize:'.85rem'}}>Correct answer: {q.options[q.answer]}</p><p style={{color:'#64748b',fontSize:'.82rem'}}>{q.explain}</p></div>)}<button className="btn-primary" onClick={()=>{setIndex(0);setAnswers({});setDone(false)}}>Try Again</button></section>}
 </main><Footer /></div>
}
