"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
type Mode = "login" | "signup";
export function AuthForm() {
 const router=useRouter(); const [mode,setMode]=useState<Mode>("signup"); const [name,setName]=useState(""); const [email,setEmail]=useState(""); const [password,setPassword]=useState(""); const [busy,setBusy]=useState(false); const [message,setMessage]=useState(""); const [error,setError]=useState("");
 async function handleSubmit(event:FormEvent<HTMLFormElement>){event.preventDefault();setBusy(true);setError("");setMessage("");
  try{const supabase=createClient();if(mode==="signup"){if(name.trim().length<2)throw new Error("Informe seu nome.");if(password.length<8)throw new Error("A senha precisa ter pelo menos 8 caracteres.");
   const {data,error:authError}=await supabase.auth.signUp({email:email.trim(),password,options:{data:{full_name:name.trim()},emailRedirectTo:`${window.location.origin}/auth/callback`}});
   if(authError)throw authError;if(data.session){router.push("/onboarding");router.refresh();return;}setMessage("Conta criada. Confira seu e-mail para confirmar o cadastro e depois entre na plataforma.");setMode("login");
  }else{const {error:authError}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(authError)throw authError;router.push("/dashboard");router.refresh();}
  }catch(cause){setError(cause instanceof Error?cause.message:"Não foi possível concluir. Tente novamente.");}finally{setBusy(false);}
 }
 return <div className="auth-form-wrap"><div className="auth-tabs"><button type="button" className={mode==="signup"?"selected":""} onClick={()=>{setMode("signup");setError("");setMessage("");}}>Criar conta</button><button type="button" className={mode==="login"?"selected":""} onClick={()=>{setMode("login");setError("");setMessage("");}}>Entrar</button></div>
 <form className="auth-form" onSubmit={handleSubmit}>{mode==="signup"&&<label>Seu nome<input autoComplete="name" value={name} onChange={e=>setName(e.target.value)} placeholder="Como podemos chamar você?" required minLength={2}/></label>}
 <label>E-mail<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="voce@empresa.com" required/></label><label>Senha<input type="password" autoComplete={mode==="signup"?"new-password":"current-password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Mínimo de 8 caracteres" required minLength={8}/></label>
 {error&&<p className="form-message error" role="alert">{error}</p>}{message&&<p className="form-message success" role="status">{message}</p>}<button className="primary-button auth-submit" type="submit" disabled={busy}>{busy?"Aguarde...":mode==="signup"?"Criar minha conta":"Entrar na MARKETIA.AI"} <span>↗</span></button></form>
 <p className="auth-switch">{mode==="signup"?"Já tem uma conta?":"Ainda não tem conta?"} <button type="button" onClick={()=>{setMode(mode==="signup"?"login":"signup");setError("");setMessage("");}}>{mode==="signup"?"Entrar":"Criar conta"}</button></p></div>;
}
