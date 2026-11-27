import React, { useEffect, useRef, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import * as faceapi from 'face-api.js';
import {
  BarChart3, Bell, CalendarDays, Camera, CheckCircle2, ChevronRight, ClipboardCheck,
  Eye, EyeOff, History, LayoutDashboard, LogOut, Menu, ShieldCheck, Users, UserRound,
  Baby, ScanFace, Settings, UserPlus, XCircle, AlertTriangle, Mail
} from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis, Cell
} from 'recharts';

const API = 'http://localhost:5000';
const api = axios.create({ baseURL: API });
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const COLORS = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

function Login() {
  const [role, setRole] = useState('TEACHER');
  const [email, setEmail] = useState(role === 'TEACHER' ? 'teacher@school.com' : 'parent@gmail.com');
  const [password, setPassword] = useState(role === 'TEACHER' ? 'Teacher@123' : 'Parent@123');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const chooseRole = (next) => {
    setRole(next);
    setEmail(next === 'TEACHER' ? 'teacher@school.com' : 'parent@gmail.com');
    setPassword(next === 'TEACHER' ? 'Teacher@123' : 'Parent@123');
  };
  const submit = async (event) => {
    event.preventDefault();
    setError('');
    try {
      const { data } = await api.post('/api/auth/login', { email, password, role });
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      navigate(data.user.role === 'TEACHER' ? '/teacher' : '/parent');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to connect to the server');
    }
  };

  return (
    <main className="login-page">
      <section className="login-brand">
        <div className="brand-mark"><ShieldCheck size={30} /><span>SafePickup</span></div>
        <div className="hero-illustration">
          <div className="hero-shield"><ShieldCheck size={74} /></div>
          <div className="floating-chip chip-one"><Camera size={20} /> Face verified</div>
          <div className="floating-chip chip-two"><CheckCircle2 size={20} /> Child safe</div>
        </div>
        <h1>AI-Powered Child<br />Pickup Security</h1>
        <p>Verified identities. Authorized releases. Peace of mind.</p>
      </section>
      <section className="login-form-panel">
        <form className="login-card" onSubmit={submit}>
          <div className="login-heading">
            <h2>Welcome back</h2>
            <p>Sign in to continue to your dashboard</p>
          </div>
          <div className="role-tabs">
            <button type="button" className={role === 'TEACHER' ? 'active' : ''} onClick={() => chooseRole('TEACHER')}>
              <UserRound size={18} /> Teacher Login
            </button>
            <button type="button" className={role === 'PARENT' ? 'active' : ''} onClick={() => chooseRole('PARENT')}>
              <Users size={18} /> Parent Login
            </button>
          </div>
          {error && <div className="alert error"><AlertTriangle size={18} /> {error}</div>}
          <label>Email Address
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="name@school.com" />
          </label>
          <label>Password
            <div className="password-input">
              <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} required />
              <button type="button" onClick={() => setShow(!show)} aria-label="Show password">{show ? <EyeOff size={18}/> : <Eye size={18}/>}</button>
            </div>
          </label>
          <button className="primary login-button" type="submit">Sign In <ChevronRight size={18}/></button>
          <p className="demo-note">Demo: {role === 'TEACHER' ? 'teacher@school.com / Teacher@123' : 'parent@gmail.com / Parent@123'}</p>
        </form>
      </section>
    </main>
  );
}

function Protected({ role, children }) {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  if (!token) return <Navigate to="/login" replace />;
  if (role && user?.role !== role) return <Navigate to={user?.role === 'TEACHER' ? '/teacher' : '/parent'} replace />;
  return children;
}

const teacherLinks = [
  ['/teacher', 'Dashboard', LayoutDashboard],
  ['/teacher/children/register', 'Register Child', Baby],
  ['/teacher/parents/register', 'Register Parent', UserPlus],
  ['/teacher/guardians/register', 'Register Guardian', ShieldCheck],
  ['/teacher/children', 'Registered Children', Users],
  ['/teacher/parents', 'Registered Parents', Users],
  ['/teacher/guardians', 'Registered Guardians', ShieldCheck],
  ['/teacher/scanner', 'Live Face Scanner', ScanFace],
  ['/teacher/pickups', 'Pickup Management', ClipboardCheck],
  ['/teacher/history', 'Pickup History', History],
  ['/teacher/notifications', 'Notifications', Bell],
  ['/teacher/reports', 'Reports & Statistics', BarChart3],
];

function Layout({ role, children }) {
  const [open, setOpen] = useState(true);
  const location = useLocation();
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const links = role === 'TEACHER' ? teacherLinks : [
    ['/parent', 'Dashboard', LayoutDashboard],
    ['/parent/children', 'My Children', Baby],
    ['/parent/history', 'Pickup History', History],
    ['/parent/requests', 'Pickup Requests', ClipboardCheck],
    ['/parent/guardians', 'Authorized Guardians', ShieldCheck],
    ['/parent/notifications', 'Notifications', Bell],
  ];
  const logout = () => {
    localStorage.clear();
    navigate('/login');
  };
  return (
    <div className={`app-shell ${open ? '' : 'collapsed'}`}>
      <aside className="sidebar">
        <div className="sidebar-brand"><ShieldCheck size={25}/><span>SafePickup</span></div>
        <nav>
          {links.map(([path,label,Icon]) => (
            <Link key={path} to={path} className={location.pathname === path ? 'active' : ''}>
              <Icon size={19}/><span>{label}</span>
            </Link>
          ))}
        </nav>
        <button className="sidebar-logout" onClick={logout}><LogOut size={19}/><span>Logout</span></button>
      </aside>
      <div className="main-area">
        <header className="topbar">
          <button className="menu-button" onClick={() => setOpen(!open)}><Menu size={21}/></button>
          <div className="topbar-title">{role === 'TEACHER' ? 'Teacher Portal' : 'Parent Portal'}</div>
          <div className="topbar-actions"><button className="icon-button"><Bell size={19}/><i/></button><div className="avatar">{user.name?.[0] || 'U'}</div></div>
        </header>
        <div className="content">{children}</div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, tone }) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={22}/></div><div><span>{title}</span><strong>{value ?? 0}</strong></div></div>;
}

function PageHeading({ title, subtitle, action }) {
  return <div className="page-heading"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action}</div>;
}

function TeacherDashboard() {
  const [data,setData]=useState(null);
  const [reports,setReports]=useState(null);
  useEffect(()=>{ api.get('/api/dashboard').then(r=>setData(r.data)); api.get('/api/reports').then(r=>setReports(r.data)); },[]);
  if(!data) return <Loading />;
  const s=data.stats;
  return <>
    <PageHeading title="Good day, Teacher" subtitle="Here is today's child pickup overview."/>
    <div className="stats-grid">
      <StatCard title="Registered Children" value={s.children} icon={Baby} tone="blue"/>
      <StatCard title="Registered Parents" value={s.parents} icon={Users} tone="green"/>
      <StatCard title="Registered Guardians" value={s.guardians} icon={ShieldCheck} tone="purple"/>
      <StatCard title="Successful Pickups" value={s.successful} icon={CheckCircle2} tone="green"/>
      <StatCard title="Pending Approvals" value={s.pending} icon={AlertTriangle} tone="orange"/>
      <StatCard title="Rejected Requests" value={s.rejected} icon={XCircle} tone="red"/>
    </div>
    <div className="dashboard-grid">
      <section className="panel chart-panel"><h3>Daily Pickup Activity</h3>
        <ResponsiveContainer width="100%" height={230}>
          <LineChart data={reports?.daily || []}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name"/><YAxis/><Tooltip/><Line type="monotone" dataKey="value" stroke="#2563eb" strokeWidth={3}/></LineChart>
        </ResponsiveContainer>
      </section>
      <section className="panel"><h3>Recent Transactions</h3>
        {data.recentPickups.map(p=><div className="activity-row" key={p.id}><div className="activity-icon"><CheckCircle2 size={17}/></div><div><strong>{p.person_name}</strong><span>{p.child_name} · {p.pickup_time}</span></div><b>{p.status}</b></div>)}
        {!data.recentPickups.length && <Empty text="No pickup transactions yet"/>}
      </section>
    </div>
    <div className="dashboard-grid lower">
      <section className="panel"><h3>Pending Parent Approvals</h3>
        {data.pendingRequests.map(r=><div className="activity-row" key={r.id}><div className="activity-icon orange"><AlertTriangle size={17}/></div><div><strong>{r.child_name}</strong><span>{r.detection_date} {r.detection_time}</span></div><Link className="text-link" to="/teacher/pickups">Review</Link></div>)}
        {!data.pendingRequests.length && <Empty text="No pending approvals"/>}
      </section>
      <section className="panel"><h3>Quick Actions</h3><div className="quick-actions">
        <Link to="/teacher/children/register"><Baby/><span>Register Child</span></Link>
        <Link to="/teacher/scanner"><ScanFace/><span>Scan Face</span></Link>
        <Link to="/teacher/parents/register"><UserPlus/><span>Add Parent</span></Link>
        <Link to="/teacher/reports"><BarChart3/><span>View Reports</span></Link>
      </div></section>
    </div>
  </>;
}

function Loading(){return <div className="loading"><span/><p>Loading...</p></div>}
function Empty({text}){return <div className="empty-state"><Camera size={28}/><p>{text}</p></div>}

const MODEL_URL = 'https://justadudewhohacks.github.io/face-api.js/models';
let modelsLoading = null;
async function loadFaceModels(){
  if (!modelsLoading) modelsLoading = Promise.all([
    faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
    faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
    faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)
  ]);
  return modelsLoading;
}

function FaceCapture({ label='REGISTER FACE', onCaptured, compact=false }) {
  const videoRef = useRef(null);
  const [stream,setStream]=useState(null);
  const [status,setStatus]=useState('Camera stopped');
  const [preview,setPreview]=useState('');
  const [descriptor,setDescriptor]=useState(null);
  const [busy,setBusy]=useState(false);

  useEffect(()=>()=>{ stream?.getTracks().forEach(t=>t.stop()); },[stream]);

  const start=async()=>{
    try {
      setStatus('Starting camera...');
      await loadFaceModels();
      const media=await navigator.mediaDevices.getUserMedia({video:{width:640,height:480,facingMode:'user'},audio:false});
      setStream(media);
      if(videoRef.current){ videoRef.current.srcObject=media; await videoRef.current.play(); }
      setStatus('Position face inside the guide');
    } catch(err){ setStatus(err.message || 'Camera or model access failed'); }
  };
  const stop=()=>{ stream?.getTracks().forEach(t=>t.stop()); setStream(null); setStatus('Camera stopped'); };
  const capture=async()=>{
    if(!videoRef.current) return;
    setBusy(true);
    try{
      const result=await faceapi.detectSingleFace(videoRef.current,new faceapi.TinyFaceDetectorOptions({inputSize:416,scoreThreshold:.5}))
        .withFaceLandmarks().withFaceDescriptor();
      if(!result){ setStatus('Please position the face properly in front of the camera.'); setBusy(false); return; }
      const canvas=document.createElement('canvas');
      canvas.width=videoRef.current.videoWidth; canvas.height=videoRef.current.videoHeight;
      canvas.getContext('2d').drawImage(videoRef.current,0,0);
      const image=canvas.toDataURL('image/jpeg',.88);
      const descriptorArray=Array.from(result.descriptor);
      setPreview(image); setDescriptor(descriptorArray); setStatus('Face Detected Successfully');
      onCaptured({photograph:image,descriptor:descriptorArray});
    }catch(err){ setStatus(err.message || 'Unable to capture face'); }
    setBusy(false);
  };
  return <div className={`face-capture ${compact?'compact':''}`}>
    <div className="camera-box">
      {preview ? <img src={preview} alt="Captured face"/> : <video ref={videoRef} muted playsInline/>}
      {!preview && <div className="face-guide"/>}
    </div>
    <div className="capture-controls">
      <div className={`capture-status ${descriptor?'success':''}`}><ScanFace size={17}/>{status}</div>
      <div>
        {!stream ? <button type="button" className="secondary" onClick={start}><Camera size={17}/>{label}</button> :
          <><button type="button" className="secondary" onClick={capture} disabled={busy}><ScanFace size={17}/>Capture Face</button>
          <button type="button" className="danger-outline" onClick={stop}>Stop Camera</button></>}
      </div>
    </div>
  </div>;
}

function TextField({label,...props}){return <label>{label}<input {...props}/></label>}
function SelectField({label,options=[],...props}){return <label>{label}<select {...props}><option value="">Select...</option>{options.map(o=><option key={o.id||o.value} value={o.id||o.value}>{o.name||o.label}</option>)}</select></label>}

function RegisterChild(){
  const [children,setChildren]=useState([]);
  const [form,setForm]=useState({name:'',dob:'',gender:'',class_group:'',emergency_contact:''});
  const [face,setFace]=useState(null);
  const [message,setMessage]=useState('');
  const change=e=>setForm({...form,[e.target.name]:e.target.value});
  const submit=async(e)=>{
    e.prevent?.(e); e.preventDefault();
    setMessage('');
    if(!face){setMessage('Child face registration is required');return;}
    try{await api.post('/api/children',{...form,...face});setMessage('CHILD REGISTERED SUCCESSFULLY!');setForm({name:'',dob:'',gender:'',class_group:'',emergency_contact:''});setFace(null);}catch(err){setMessage(err.response?.data?.message||'Registration failed');}
  };
  useEffect(()=>{api.get('/api/children').then(r=>setChildren(r.data));},[]);
  return <>
    <PageHeading title="Register Child" subtitle="Create a child profile and capture their verified face."/>
    {message&&<div className={`toast ${message.includes('SUCCESSFULLY')?'success':'error'}`}>{message}</div>}
    <form className="form-layout" onSubmit={submit}>
      <section className="panel form-section">
        <h3>Child Information</h3>
        <div className="form-grid">
          <TextField label="Child Full Name" name="name" value={form.name} onChange={change} required/>
          <TextField label="Date of Birth" name="dob" type="date" value={form.dob} onChange={change}/>
          <SelectField label="Gender" name="gender" value={form.gender} onChange={change} options={[{value:'Male',label:'Male'},{value:'Female',label:'Female'},{value:'Other',label:'Other'}]}/>
          <TextField label="Class or Group" name="class_group" value={form.class_group} onChange={change} placeholder="Grade 3 - A"/>
          <TextField label="Emergency Contact" name="emergency_contact" value={form.emergency_contact} onChange={change}/>
        </div>
      </section>
      <section className="panel form-section">
        <h3>Face Registration</h3>
        <FaceCapture label="OPEN WEBCAM AND REGISTER CHILD FACE" onCaptured={setFace}/>
      </section>
      <div className="form-actions"><button className="primary" type="submit"><UserPlus size={17}/>Register Child</button></div>
    </form>
  </>;
}

function RegisterPerson({guardian=false}){
  const [children,setChildren]=useState([]);
  const [face,setFace]=useState(null);
  const [message,setMessage]=useState('');
  const [form,setForm]=useState({name:'',relationship:guardian?'':'Father',email:'',mobile:'',address:'',password:'',confirmPassword:'',permissionStatus:'ACTIVE'});
  const [childIds,setChildIds]=useState([]);
  useEffect(()=>{api.get('/api/children').then(r=>setChildren(r.data));},[]);
  const change=e=>setForm({...form,[e.target.name]:e.target.value});
  const submit=async(e)=>{
    e.preventDefault();
    if(!face){setMessage('Face registration is required');return;}
    if(!guardian && form.password!==form.confirmPassword){setMessage('Passwords do not match');return;}
    if(!childIds.length){setMessage('Select at least one child');return;}
    try{
      await api.post(guardian?'/api/guardians':'/api/parents',{...form,...face,childIds,permissionStatus:form.permissionStatus});
      setMessage(guardian?'Guardian Registered Successfully!':'Parent Registered Successfully!');
      setFace(null);setForm({name:'',relationship:guardian?'':'Father',email:'',mobile:'',address:'',password:'',confirmPassword:'',permissionStatus:'ACTIVE'});setChildIds([]);
    }catch(err){setMessage(err.response?.data?.message||'Registration failed');}
  };
  return <>
    <PageHeading title={guardian?'Register Guardian':'Register Parent'} subtitle={guardian?'Register an authorized person for a specific child.':'Create separate login credentials for each parent.'}/>
    {message&&<div className={`toast ${message.includes('Successfully')?'success':'error'}`}>{message}</div>}
    <form className="form-layout" onSubmit={submit}>
      <section className="panel form-section">
        <h3>{guardian?'Guardian Information':'Parent Information'}</h3>
        <div className="form-grid">
          <TextField label={guardian?'Guardian Full Name':'Parent Full Name'} name="name" value={form.name} onChange={change} required/>
          {guardian ? (
            <TextField label="Relationship with Child" name="relationship" value={form.relationship} onChange={change} placeholder="Grandparent / Babysitter"/>
          ) : (
            <SelectField label="Relationship" name="relationship" value={form.relationship} onChange={change} options={[{value:'Father',label:'Father'},{value:'Mother',label:'Mother'}]}/>
          )}
          <TextField label="Email Address" name="email" type="email" value={form.email} onChange={change}/>
          <TextField label="Mobile Number" name="mobile" value={form.mobile} onChange={change}/>
          <TextField label="Address" name="address" value={form.address} onChange={change}/>
          {!guardian&&<><TextField label="Password" name="password" type="password" value={form.password} onChange={change} required/><TextField label="Confirm Password" name="confirmPassword" type="password" value={form.confirmPassword} onChange={change} required/></>}
          {guardian && (
            <SelectField label="Permission Status" name="permissionStatus" value={form.permissionStatus} onChange={change} options={[{value:'ACTIVE',label:'Active'},{value:'INACTIVE',label:'Inactive'}]}/>
          )}
        </div>
        <label className="multi-select">Select Child / Children
          <div>{children.map(c=><button type="button" key={c.id} className={childIds.includes(c.id)?'selected':''} onClick={()=>setChildIds(v=>v.includes(c.id)?v.filter(id=>id!==c.id):[...v,c.id])}>{c.name}</button>)}</div>
        </label>
      </section>
      <section className="panel form-section"><h3>Face Registration</h3><FaceCapture label={guardian?'REGISTER GUARDIAN FACE':'REGISTER PARENT FACE'} onCaptured={setFace}/></section>
      <div className="form-actions"><button className="primary" type="submit"><UserPlus size={17}/>{guardian?'Register Guardian':'Register Parent'}</button></div>
    </form>
  </>;
}

function TablePage({kind}){
  const [rows,setRows]=useState([]);
  const [search,setSearch]=useState('');
  useEffect(()=>{
    api.get(kind==='child'?'/api/children':kind==='parent'?'/api/parents':'/api/guardians').then(r=>setRows(r.data));
  },[kind]);
  const filtered=rows.filter(r=>(r.name||'').toLowerCase().includes(search.toLowerCase()));
  return <>
    <PageHeading title={kind==='child'?'Registered Children':kind==='parent'?'Registered Parents':'Registered Guardians'}
      subtitle="Manage active registrations and associated permissions."
      action={<Link className="primary" to={`/teacher/${kind==='child'?'children':kind==='parent'?'parents':'guardians'}/register`}><UserPlus size={17}/>Add New</Link>}/>
    <section className="panel table-panel">
      <div className="table-tools"><div className="search-box">Search <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by name"/></div></div>
      <div className="table-wrap"><table><thead><tr>
        <th>Photograph</th><th>Name</th><th>{kind==='child'?'Child ID':kind==='guardian'?'Guardian ID':'Relationship'}</th>
        <th>{kind==='child'?'Class':'Details'}</th><th>Status</th><th>Actions</th>
      </tr></thead><tbody>
        {filtered.map(r=><tr key={r.id}>
          <td>{r.photograph?<img className="table-photo" src={`${API}${r.photograph}`} alt=""/>:<div className="table-photo placeholder"><UserRound size={20}/></div>}</td>
          <td><strong>{r.name}</strong><span>{r.email||r.child_code||''}</span></td>
          <td>{kind==='child'?r.child_code:kind==='parent'?r.relationship:r.guardian_code}</td>
          <td>{kind==='child'?r.class_group:r.children||r.mobile||r.address||'-'}</td>
          <td><span className={`status ${r.active===0?'inactive':'active'}`}>{r.active===0?'Inactive':'Active'}</span></td>
          <td><div className="row-actions"><button title="View"><Eye size={16}/></button>{kind==='child'&&<button onClick={async()=>{await api.patch(`/api/children/${r.id}/status`,{active:!r.active});setRows(v=>v.map(x=>x.id===r.id?{...x,active:x.active?0:1}:x));}} title="Activate/Deactivate"><ShieldCheck size={16}/></button>}</div></td>
        </tr>)}
      </tbody></table></div>
      {!filtered.length&&<Empty text={`No registered ${kind}s yet`}/>}
    </section>
  </>;
}

function Scanner(){
  const [children,setChildren]=useState([]);
  const [childId,setChildId]=useState('');
  const [stream,setStream]=useState(null);
  const [status,setStatus]=useState('Camera stopped');
  const [faceImage,setFaceImage]=useState('');
  const [result,setResult]=useState(null);
  const videoRef=useRef(null);
  useEffect(()=>{api.get('/api/children').then(r=>setChildren(r.data));return()=>stream?.getTracks().forEach(t=>t.stop());},[]);
  const start=async()=>{try{await loadFaceModels();const s=await navigator.mediaDevices.getUserMedia({video:{width:640,height:480,facingMode:'user'},audio:false});setStream(s);videoRef.current.srcObject=s;await videoRef.current.play();setStatus('Face detection ready');}catch(e){setStatus(e.message)}};
  const stop=()=>{stream?.getTracks().forEach(t=>t.stop());setStream(null);setStatus('Camera stopped');};
  const scan=async()=>{
    if(!videoRef.current)return;
    setStatus('Scanning face...');
    try{
      const detected=await faceapi.detectSingleFace(videoRef.current,new faceapi.TinyFaceDetectorOptions({inputSize:416,scoreThreshold:.5}))
        .withFaceLandmarks().withFaceDescriptor();
      const canvas=document.createElement('canvas');canvas.width=videoRef.current.videoWidth;canvas.height=videoRef.current.videoHeight;
      canvas.getContext('2d').drawImage(videoRef.current,0,0);
      const image=canvas.toDataURL('image/jpeg',.88);setFaceImage(image);
      if(!detected){setStatus('No clear face detected');setResult({type:'NO_FACE',photograph:image});return;}
      const {data}=await api.post('/api/scan',{descriptor:Array.from(detected.descriptor)});
      setResult({...data,photograph:image});
      setStatus(data.type==='UNKNOWN'?'Unknown person detected':'Identity recognized');
    }catch(e){setStatus(e.response?.data?.message||e.message);}
  };
  const release=async()=>{
    if(!result?.person&&!result?.approvedRequestId)return;
    const person=result.person;
    const target=result.children?.find(c=>String(c.id)===String(childId))||result.children?.[0];
    if(!target){setStatus('Select a child for this pickup');return;}
    await api.post('/api/pickups',{childId:target.id,personType:result.type,personId:person?.id,personName:person?.name,relationship:person?.relationship,verificationType:'Face Recognition'});
    setResult({type:'RELEASED',name:target.name});
  };
  const unknownRequest=async()=>{
    if(!childId){setStatus('Please select the child for pickup');return;}
    await api.post('/api/pickup-requests',{childId:Number(childId),photograph:faceImage});
    setResult({type:'WAITING',childId});
  };
  return <>
    <PageHeading title="Live Face Scanner" subtitle="Scan a person before authorizing child release."/>
    <div className="scanner-layout">
      <section className="panel scanner-camera">
        <div className="scanner-video">{stream?<video ref={videoRef} muted playsInline/>:<div className="camera-placeholder"><Camera size={48}/><p>Camera is stopped</p></div>}<div className="face-guide large"/></div>
        <div className="scanner-controls">
          <button className="secondary" onClick={start}><Camera size={17}/>Start Camera</button>
          <button className="danger-outline" onClick={stop}>Stop Camera</button>
          <button className="primary" onClick={scan}><ScanFace size={17}/>Capture &amp; Scan</button>
        </div>
        <div className="capture-status"><ShieldCheck size={17}/>{status}</div>
      </section>
      <aside className="panel recognition-panel">
        {!result&&<Empty text="Recognition result will appear here"/>}
        {result?.type==='PARENT'&&<div className="verification success-screen">
          <div className="verification-icon"><CheckCircle2 size={38}/></div><h2>IDENTITY VERIFIED</h2><h3>AUTHORIZED PARENT</h3>
          {result.person.photograph&&<img src={`${API}${result.person.photograph}`} alt=""/>}
          <dl><dt>Parent Name</dt><dd>{result.person.name}</dd><dt>Relationship</dt><dd>{result.person.relationship}</dd></dl>
          <select value={childId} onChange={e=>setChildId(e.target.value)}><option value="">Select child</option>{(result.children||[]).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <button className="primary release" onClick={release}>RELEASE CHILD</button>
        </div>}
        {result?.type==='GUARDIAN'&&<div className="verification success-screen">
          <div className="verification-icon"><CheckCircle2 size={38}/></div><h2>AUTHORIZED GUARDIAN VERIFIED</h2>
          {result.person.photograph&&<img src={`${API}${result.person.photograph}`} alt=""/>}
          <dl><dt>Guardian Name</dt><dd>{result.person.name}</dd><dt>Relationship</dt><dd>{result.person.relationship}</dd></dl>
          <select value={childId} onChange={e=>setChildId(e.target.value)}><option value="">Select child</option>{(result.children||[]).filter(c=>c.permission_status==='ACTIVE').map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <button className="primary release" onClick={release}>RELEASE CHILD</button>
        </div>}
        {(result?.type==='UNKNOWN'||result?.type==='NO_FACE')&&<div className="verification unknown-screen">
          <div className="verification-icon"><XCircle size={38}/></div><h2>{result.type==='NO_FACE'?'NO FACE DETECTED':'UNKNOWN PERSON DETECTED!'}</h2>
          {faceImage&&<img src={faceImage} alt="Unknown person"/>}
          <select value={childId} onChange={e=>setChildId(e.target.value)}><option value="">Select child being requested</option>{children.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <button className="danger" onClick={unknownRequest}>CREATE PARENT APPROVAL REQUEST</button>
        </div>}
        {result?.type==='WAITING'&&<div className="verification waiting-screen"><AlertTriangle size={42}/><h2>WAITING FOR PARENT APPROVAL</h2><p>The child will remain blocked until the parent approves in the dashboard.</p></div>}
        {result?.type==='RELEASED'&&<div className="verification success-screen"><CheckCircle2 size={42}/><h2>CHILD RELEASED SUCCESSFULLY!</h2></div>}
      </aside>
    </div>
  </>;
}

function PickupPage({requests=false}){
  const [rows,setRows]=useState([]);
  const [filter,setFilter]=useState('');
  useEffect(()=>{api.get(requests?'/api/pickup-requests':'/api/pickups').then(r=>setRows(r.data));},[requests]);
  const filtered=rows.filter(r=>!filter||(r.status||'').includes(filter));
  return <>
    <PageHeading title={requests?'Pickup Requests':'Pickup Management'} subtitle="Search and review all child release activity."/>
    <section className="panel table-panel">
      <div className="table-tools"><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All statuses</option><option>PENDING</option><option>APPROVED</option><option>REJECTED</option><option>SUCCESSFUL</option></select></div>
      <div className="table-wrap"><table><thead><tr>{requests?<><th>Child</th><th>Unknown Photograph</th><th>Date / Time</th><th>Status</th></>:<><th>Child</th><th>Pickup Person</th><th>Relationship</th><th>Date / Time</th><th>Verification</th><th>Status</th></>}</tr></thead><tbody>
        {filtered.map(r=>requests?<tr key={r.id}><td>{r.child_name}</td><td>{r.unknown_photograph?<img className="table-photo" src={`${API}${r.unknown_photograph}`} alt=""/>:'-'}</td><td>{r.detection_date} {r.detection_time}</td><td><span className={`status ${r.status?.toLowerCase()}`}>{r.status}</span></td></tr>:<tr key={r.id}><td>{r.child_name}</td><td>{r.person_name}</td><td>{r.relationship}</td><td>{r.pickup_date}<br/>{r.pickup_time}</td><td>{r.verification_type}</td><td><span className="status active">{r.status}</span></td></tr>)}
      </tbody></table></div>
      {!filtered.length&&<Empty text="No records found"/>}
    </section>
  </>;
}

function ParentDashboard(){
  const [data,setData]=useState(null);
  const [reports,setReports]=useState(null);
  useEffect(()=>{api.get('/api/dashboard').then(r=>setData(r.data));api.get('/api/reports').then(r=>setReports(r.data));},[]);
  if(!data)return <Loading />;
  const s=data.stats;
  return <>
    <PageHeading title="Parent Dashboard" subtitle="Monitor your children and respond to pickup requests."/>
    <div className="stats-grid">
      <StatCard title="My Children" value={s.children} icon={Baby} tone="blue"/>
      <StatCard title="Successful Pickups" value={s.successful} icon={CheckCircle2} tone="green"/>
      <StatCard title="Pending Approvals" value={s.pending} icon={AlertTriangle} tone="orange"/>
      <StatCard title="Rejected Requests" value={s.rejected} icon={XCircle} tone="red"/>
    </div>
    <div className="dashboard-grid">
      <section className="panel chart-panel"><h3>Weekly Pickup Activity</h3><ResponsiveContainer width="100%" height={260}><BarChart data={reports?.weekly||[]}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name"/><YAxis/><Tooltip/><Bar dataKey="value" fill="#2563eb" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></section>
      <section className="panel"><h3>My Children</h3><div className="child-card-grid">{data.children.map(c=><div className="child-card" key={c.id}>{c.photograph?<img src={`${API}${c.photograph}`} alt=""/>:<div className="child-placeholder"><Baby/></div>}<div><strong>{c.name}</strong><span>{c.child_code} · {c.class_group}</span></div></div>)}</div>{!data.children.length&&<Empty text="No children are linked to this account"/>}</section>
    </div>
  </>;
}

function ParentChildren(){
  const [rows,setRows]=useState([]);
  const [guardians,setGuardians]=useState([]);
  useEffect(()=>{api.get('/api/children').then(r=>setRows(r.data));api.get('/api/guardians').then(r=>setGuardians(r.data));},[]);
  return <>
    <PageHeading title="My Children" subtitle="Children linked to your parent account."/>
    <div className="child-list">{rows.map(c=><section className="panel child-detail" key={c.id}>{c.photograph?<img src={`${API}${c.photograph}`} alt=""/>:<div className="child-placeholder large"><Baby/></div>}<div><h3>{c.name}</h3><p>{c.child_code} · {c.class_group}</p><span className="status active">{c.active?'Active':'Inactive'}</span><h4>Authorized Guardians</h4><p>{guardians.filter(g=>String(g.child_id)===String(c.id)).map(g=>g.name).join(', ')||'No guardian registered'}</p></div></section>)}</div>
    {!rows.length&&<section className="panel"><Empty text="No children linked to this account"/></section>}
  </>;
}

function ParentRequests(){
  const [rows,setRows]=useState([]);
  const load=()=>api.get('/api/pickup-requests').then(r=>setRows(r.data));
  useEffect(()=>{load();},[]);
  const action=async(id,next)=>{await api.patch(`/api/pickup-requests/${id}/${next}`);await load();};
  return <>
    <PageHeading title="Pickup Requests" subtitle="Approve or reject unknown-person pickup attempts."/>
    <div className="request-grid">{rows.map(r=><section className="panel request-card" key={r.id}>
      {r.unknown_photograph&&<img className="unknown-photo" src={`${API}${r.unknown_photograph}`} alt="Unknown person"/>}
      <h3>{r.child_name}</h3><p>{r.detection_date} · {r.detection_time}</p><span className={`status ${r.status.toLowerCase()}`}>{r.status}</span>
      {r.status==='PENDING'&&<div className="request-actions"><button className="success-button" onClick={()=>action(r.id,'approve')}><CheckCircle2 size={17}/>APPROVE PICKUP</button><button className="danger" onClick={()=>action(r.id,'reject')}><XCircle size={17}/>REJECT PICKUP</button></div>}
    </section>)}</div>
    {!rows.length&&<section className="panel"><Empty text="No pickup requests"/></section>}
  </>;
}

function NotificationsPage(){
  const [rows,setRows]=useState([]);
  useEffect(()=>{api.get('/api/notifications').then(r=>setRows(r.data));},[]);
  return <>
    <PageHeading title="Notifications" subtitle="Security alerts and system updates."/>
    <section className="panel notification-list">{rows.map(n=><div className="notification-row" key={n.id}><div className="activity-icon orange"><Bell size={17}/></div><div><strong>{n.title}</strong><p>{n.message}</p><span>{n.created_at} · Email: {n.email_status}</span></div></div>)}
    {!rows.length&&<Empty text="No notifications yet"/>}</section>
  </>;
}

function ParentGuardians(){
  const [rows,setRows]=useState([]);
  useEffect(()=>{api.get('/api/guardians').then(r=>setRows(r.data));},[]);
  return <>
    <PageHeading title="Authorized Guardians" subtitle="Guardians associated with your children."/>
    <div className="guardian-grid">{rows.map(g=><section className="panel guardian-card" key={g.id}>{g.photograph?<img src={`${API}${g.photograph}`} alt=""/>:<div className="table-photo placeholder"><UserRound size={24}/></div>}<h3>{g.name}</h3><p>{g.relationship} · {g.child_name}</p><span className={`status ${g.permission_status==='ACTIVE'?'active':'inactive'}`}>{g.permission_status}</span></section>)}</div>
  </>;
}

function ReportsPage(){
  const [data,setData]=useState(null);
  useEffect(()=>{api.get('/api/reports').then(r=>setData(r.data));api.get('/api/dashboard').then(r=>setData(d=>({...d,...r.data})));},[]);
  if(!data)return <Loading />;
  return <>
    <PageHeading title="Reports & Statistics" subtitle="Live analytics generated from the SQLite database."/>
    <div className="reports-grid">
      <section className="panel chart-panel"><h3>Weekly Pickup Statistics</h3><ResponsiveContainer width="100%" height={280}><BarChart data={data.weekly||[]}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name"/><YAxis/><Tooltip/><Bar dataKey="value" fill="#2563eb" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></section>
      <section className="panel chart-panel"><h3>Pickup Status Distribution</h3><ResponsiveContainer width="100%" height={280}><PieChart><Pie data={data.status||[]} dataKey="value" nameKey="name" innerRadius={65} outerRadius={100} paddingAngle={4}>{(data.status||[]).map((_,i)=><Cell key={i} fill={COLORS[i%COLORS.length]}/>)}</Pie><Tooltip/><Legend/></PieChart></ResponsiveContainer></section>
      <section className="panel chart-panel wide"><h3>Daily Pickup Count</h3><ResponsiveContainer width="100%" height={280}><LineChart data={data.daily||[]}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name"/><YAxis/><Tooltip/><Line type="monotone" dataKey="value" stroke="#10b981" strokeWidth={3}/></LineChart></ResponsiveContainer></section>
    </div>
  </>;
}

export default function App(){
  return <Routes>
    <Route path="/" element={<Navigate to="/login" replace/>}/>
    <Route path="/login" element={<Login/>}/>
    <Route path="/teacher/*" element={<Protected role="TEACHER"><Layout role="TEACHER"><Routes>
      <Route index element={<TeacherDashboard/>}/>
      <Route path="children/register" element={<RegisterChild/>}/>
      <Route path="parents/register" element={<RegisterPerson/>}/>
      <Route path="guardians/register" element={<RegisterPerson guardian/>}/>
      <Route path="children" element={<TablePage kind="child"/>}/>
      <Route path="parents" element={<TablePage kind="parent"/>}/>
      <Route path="guardians" element={<TablePage kind="guardian"/>}/>
      <Route path="scanner" element={<Scanner/>}/>
      <Route path="pickups" element={<PickupPage/>}/>
      <Route path="history" element={<PickupPage/>}/>
      <Route path="notifications" element={<NotificationsPage/>}/>
      <Route path="reports" element={<ReportsPage/>}/>
    </Routes></Layout></Protected>}/>
    <Route path="/parent/*" element={<Protected role="PARENT"><Layout role="PARENT"><Routes>
      <Route index element={<ParentDashboard/>}/>
      <Route path="children" element={<ParentChildren/>}/>
      <Route path="history" element={<PickupPage/>}/>
      <Route path="requests" element={<ParentRequests/>}/>
      <Route path="guardians" element={<ParentGuardians/>}/>
      <Route path="notifications" element={<NotificationsPage/>}/>
    </Routes></Layout></Protected>}/>
  </Routes>;
}
