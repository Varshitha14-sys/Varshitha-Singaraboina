import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Compass, Map, BookOpen, Code2, Trophy, Bot, LayoutDashboard,
  Sparkles, ChevronRight, ChevronLeft, CheckCircle2, Circle,
  ArrowRight, Rocket, Target, Zap, Brain, GraduationCap,
  Briefcase, Github, ExternalLink, Bookmark, BookmarkCheck,
  Filter, Search, Send, Menu, X, Plus, Trash2, Edit3,
  Clock, Award, Flame, Star, ShieldAlert, HelpCircle,
  ChevronDown, ChevronUp, Layers, Terminal, Cpu, Globe,
  User, MessageSquare, RefreshCw, Play, Check
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip,
  CartesianGrid, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar
} from 'recharts';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, setDoc, onSnapshot } from 'firebase/firestore';

// ============================================================================
// 1. FIREBASE INITIALIZATION (WITH GRACEFUL IN-MEMORY FALLBACK)
// ============================================================================
let db = null;
let auth = null;
let appId = 'pathpilot-ai-default';

try {
  if (typeof __firebase_config !== 'undefined' && __firebase_config) {
    const firebaseConfig = JSON.parse(__firebase_config);
    const app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    appId = typeof __app_id !== 'undefined' ? __app_id : 'pathpilot-ai-default';
  }
} catch (err) {
  console.warn('Firebase not configured, running in local session mode.');
}

// ============================================================================
// 2. GEMINI API HELPER WITH EXPONENTIAL BACKOFF
// ============================================================================
const GEMINI_MODEL = 'gemini-3-flash-preview';

async function callGeminiAPI({ prompt, systemInstruction = '', responseSchema = null }) {
  const apiKey = ''; // Provided at runtime by environment
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;

  const payload = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
  };

  if (systemInstruction) {
    payload.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  if (responseSchema) {
    payload.generationConfig = {
      responseMimeType: 'application/json',
      responseSchema,
    };
  }

  const maxRetries = 3;
  let delay = 1000;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        if (response.status === 429 && attempt < maxRetries) {
          await new Promise((res) => setTimeout(res, delay));
          delay *= 2;
          continue;
        }
        throw new Error(`API Error: ${response.status}`);
      }

      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error('Empty response from Gemini');

      return responseSchema ? JSON.parse(text) : text;
    } catch (error) {
      if (attempt === maxRetries) {
        throw error;
      }
      await new Promise((res) => setTimeout(res, delay));
      delay *= 2;
    }
  }
}

// ============================================================================
// 3. DEMONSTRATION DATA & INITIAL STATE
// ============================================================================
const DEFAULT_PROFILE = {
  name: 'Aarav Sharma',
  age: '19',
  educationLevel: 'Undergraduate',
  currentYear: '2nd Year B.Tech',
  stream: 'Computer Science & Engineering',
  favouriteSubjects: ['Data Structures', 'Mathematics', 'Design'],
  interests: ['AI & Machine Learning', 'Full-Stack Web', 'UI/UX Design'],
  hobbies: ['Hackathons', 'Open Source', 'Chess'],
  existingSkills: ['Python', 'JavaScript', 'React', 'HTML/CSS', 'Git'],
  careerAspiration: 'AI Product Engineer',
  undecidedCareer: false,
  learningStyle: 'Hands-on Projects & Visuals',
  studyTime: '2-3 hours/day',
  careerGoals: 'Build impactful AI products, win a national hackathon, and land a top tech internship.',
  onboardingCompleted: false,
};

const INITIAL_ROADMAP = [
  {
    id: 'm1',
    title: 'Core CS & Programming Foundations',
    description: 'Master Data Structures, Algorithms, and problem-solving in Python/JavaScript.',
    skills: ['Python', 'DSA', 'Git', 'Problem Solving'],
    resources: ['CS50x', 'LeetCode Easy/Medium', 'MDN Web Docs'],
    timeline: 'Months 1–2',
    completed: true,
  },
  {
    id: 'm2',
    title: 'Modern Full-Stack Development',
    description: 'Build responsive web applications using React, Tailwind CSS, and REST/GraphQL APIs.',
    skills: ['React', 'TypeScript', 'Tailwind CSS', 'Node.js'],
    resources: ['React Official Docs', 'FullStackOpen'],
    timeline: 'Months 3–4',
    completed: true,
  },
  {
    id: 'm3',
    title: 'AI & LLM Integration',
    description: 'Learn prompt engineering, Gemini API integration, and building intelligent user interfaces.',
    skills: ['Gemini API', 'Prompt Engineering', 'JSON Schemas'],
    resources: ['Google AI Studio Docs', 'DeepLearning.AI'],
    timeline: 'Months 5–6',
    completed: false,
  },
  {
    id: 'm4',
    title: 'Flagship Portfolio Projects & Hackathons',
    description: 'Ship 2 production-grade projects and compete in national-level hackathons.',
    skills: ['System Design', 'Pitching', 'Deployment'],
    resources: ['Devpost', 'Unstop', 'Vercel'],
    timeline: 'Months 7–8',
    completed: false,
  },
  {
    id: 'm5',
    title: 'Internship & Career Readiness',
    description: 'Optimize resume, practice mock interviews, and apply to high-growth tech internships.',
    skills: ['Interview Prep', 'System Design', 'Networking'],
    resources: ['Pramp', 'LinkedIn', 'YC Work at a Startup'],
    timeline: 'Months 9–12',
    completed: false,
  },
];

const DEMO_OPPORTUNITIES = [
  {
    id: 'opp-1',
    name: 'Smart India Hackathon (Demo)',
    organizer: 'Ministry of Education Innovation Cell',
    type: 'Hackathons',
    eligibility: 'Undergraduate & Postgraduate Students',
    educationLevel: 'Undergraduate',
    skills: ['React', 'Python', 'AI/ML', 'Problem Solving'],
    deadline: '2026-12-20',
    mode: 'Offline / Hybrid',
    description: 'National-level hackathon solving real-world problem statements from government ministries and industry.',
    link: 'https://www.sih.gov.in',
  },
  {
    id: 'opp-2',
    name: 'Google Summer of Code (Demo)',
    organizer: 'Google Open Source',
    type: 'Fellowships',
    eligibility: 'University Students & Open Source Beginners (18+)',
    educationLevel: 'Undergraduate',
    skills: ['Git', 'Python', 'JavaScript', 'Open Source'],
    deadline: '2027-03-15',
    mode: 'Online',
    description: 'Global program focused on bringing student developers into open source software development.',
    link: 'https://summerofcode.withgoogle.com',
  },
  {
    id: 'opp-3',
    name: 'ACE Engineering Buildathon (Demo)',
    organizer: 'ACE Engineering College, Hyderabad',
    type: 'Buildathons',
    eligibility: 'All Engineering & Intermediate Students',
    educationLevel: 'Undergraduate',
    skills: ['Web Dev', 'AI', 'UI/UX', 'Pitching'],
    deadline: '2026-12-10',
    mode: 'Offline',
    description: '36-hour intensive buildathon to create CareerOS and next-gen student productivity tools.',
    link: 'https://aceec.ac.in',
  },
  {
    id: 'opp-4',
    name: 'STEP Internship Program (Demo)',
    organizer: 'Leading Tech Corp',
    type: 'Internships',
    eligibility: '1st & 2nd Year Undergraduate Students',
    educationLevel: 'Undergraduate',
    skills: ['C++', 'Java', 'Python', 'DSA'],
    deadline: '2027-01-10',
    mode: 'Hybrid',
    description: '12-week developmental internship focused on software engineering fundamentals and mentorship.',
    link: 'https://careers.google.com',
  },
  {
    id: 'opp-5',
    name: 'INSPIRE Scholarship for Higher Education (Demo)',
    organizer: 'Dept. of Science & Technology',
    type: 'Scholarships',
    eligibility: 'Class 12 Top 1% / Undergraduate Science',
    educationLevel: 'Intermediate / Class 12',
    skills: ['Mathematics', 'Physics', 'Research'],
    deadline: '2027-01-31',
    mode: 'Online',
    description: 'Merit-based scholarship supporting students pursuing basic and natural sciences.',
    link: 'https://online-inspire.gov.in',
  },
  {
    id: 'opp-6',
    name: 'ICPC Regional Coding Contest (Demo)',
    organizer: 'ICPC Foundation',
    type: 'Coding competitions',
    eligibility: 'University Teams of 3',
    educationLevel: 'Undergraduate',
    skills: ['Algorithms', 'C++', 'Competitive Programming'],
    deadline: '2026-12-28',
    mode: 'Online',
    description: 'The premier global algorithmic programming contest for university students.',
    link: 'https://icpc.global',
  },
  {
    id: 'opp-7',
    name: 'GenAI & Prompt Engineering Workshop (Demo)',
    organizer: 'Hyderabad AI Community',
    type: 'Workshops',
    eligibility: 'Class 10, 12, UG & Fresh Graduates',
    educationLevel: 'Class 10 completed',
    skills: ['AI Literacy', 'Prompting', 'No-Code'],
    deadline: '2026-12-15',
    mode: 'Online',
    description: 'Hands-on weekend workshop introducing students to generative AI workflows and career paths.',
    link: 'https://gdg.community.dev',
  },
];

const SKILL_GROWTH_DATA = [
  { month: 'Jul', score: 35, hours: 18 },
  { month: 'Aug', score: 44, hours: 24 },
  { month: 'Sep', score: 52, hours: 30 },
  { month: 'Oct', score: 63, hours: 38 },
  { month: 'Nov', score: 74, hours: 45 },
  { month: 'Dec', score: 82, hours: 52 },
];

const READINESS_RADAR_DATA = [
  { subject: 'Technical', A: 82, fullMark: 100 },
  { subject: 'Projects', A: 70, fullMark: 100 },
  { subject: 'Problem Solving', A: 78, fullMark: 100 },
  { subject: 'Communication', A: 75, fullMark: 100 },
  { subject: 'Industry Prep', A: 65, fullMark: 100 },
];

const EDUCATION_LEVELS = [
  'Class 10 completed',
  'Intermediate / Class 12',
  'Undergraduate',
  'Final-year',
  'Fresh graduate',
];

// ============================================================================
// 4. MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  // Navigation & UI State
  const [activeView, setActiveView] = useState('landing'); // landing, onboarding, dashboard, discovery, roadmap, learning, projects, opportunities, agent
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState(null);

  // User & Persistence State
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [roadmap, setRoadmap] = useState(INITIAL_ROADMAP);
  const [discoveryResult, setDiscoveryResult] = useState(null);
  const [learningPlan, setLearningPlan] = useState(null);
  const [projects, setProjects] = useState([
    {
      id: 'proj-1',
      title: 'AI Study Buddy & Flashcard Generator',
      problemStatement: 'Students struggle to convert lengthy lecture notes into active recall study materials.',
      whyItMatters: 'Active recall improves retention by 50%+, making exam prep faster and more effective.',
      technologies: ['React', 'Tailwind CSS', 'Gemini API'],
      roadmap: ['Build note input UI', 'Integrate Gemini structured JSON', 'Add spaced repetition quiz mode'],
      features: ['PDF/Text paste', 'Auto-generated flashcards', 'Confidence tracking'],
      expectedOutcome: 'A deployed web app used by peers for exam revision.',
      portfolioDescription: 'Built an AI-powered study companion using React and Gemini API that transforms raw notes into interactive flashcards.',
      difficulty: 'Beginner',
      status: 'In Progress',
      githubUrl: 'https://github.com/example/ai-study-buddy',
    },
  ]);
  const [savedOpportunities, setSavedOpportunities] = useState(['opp-1', 'opp-3']);
  const [chatMessages, setChatMessages] = useState([
    {
      id: 'c1',
      role: 'assistant',
      text: "Hi! I'm **PathPilot Career Agent**, your personal AI career companion. I know your profile, skills, and roadmap. Ask me anything about career paths, project ideas, hackathons, or interview prep!",
    },
  ]);

  // Helper to show non-blocking toast notifications
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // ============================================================================
  // FIREBASE AUTH & REAL-TIME SYNC
  // ============================================================================
  useEffect(() => {
    if (!auth) return;
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (e) {
        console.warn('Auth fallback:', e.message);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user || !db) return;
    const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'pathpilot', 'state');
    const unsubscribe = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data.profile) setProfile(data.profile);
          if (data.roadmap) setRoadmap(data.roadmap);
          if (data.discoveryResult) setDiscoveryResult(data.discoveryResult);
          if (data.learningPlan) setLearningPlan(data.learningPlan);
          if (data.projects) setProjects(data.projects);
          if (data.savedOpportunities) setSavedOpportunities(data.savedOpportunities);
        }
      },
      (error) => {
        console.warn('Firestore sync error:', error.message);
      }
    );
    return () => unsubscribe();
  }, [user]);

  const persistState = async (updates) => {
    if (!user || !db) return;
    try {
      const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'pathpilot', 'state');
      await setDoc(docRef, updates, { merge: true });
    } catch (e) {
      console.warn('Could not sync to cloud:', e.message);
    }
  };

  // Computed Stats
  const roadmapProgress = useMemo(() => {
    if (!roadmap.length) return 0;
    const done = roadmap.filter((m) => m.completed).length;
    return Math.round((done / roadmap.length) * 100);
  }, [roadmap]);

  const completedProjectsCount = useMemo(
    () => projects.filter((p) => p.status === 'Completed').length,
    [projects]
  );

  // ============================================================================
  // NAVIGATION ITEMS
  // ============================================================================
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'discovery', label: 'AI Career Discovery', icon: Compass },
    { id: 'roadmap', label: 'Career Roadmap', icon: Map },
    { id: 'learning', label: 'AI Learning Hub', icon: BookOpen },
    { id: 'projects', label: 'Project Builder', icon: Code2 },
    { id: 'opportunities', label: 'Opportunities', icon: Trophy },
    { id: 'agent', label: 'Career Agent', icon: Bot, badge: 'AI' },
  ];

  // ============================================================================
  // RENDER: LANDING PAGE
  // ============================================================================
  if (activeView === 'landing') {
    return (
      <LandingPage
        onGetStarted={() => setActiveView('onboarding')}
        onExplore={() => setActiveView('discovery')}
        onOpenApp={() => setActiveView('dashboard')}
      />
    );
  }

  // ============================================================================
  // RENDER: ONBOARDING
  // ============================================================================
  if (activeView === 'onboarding') {
    return (
      <OnboardingView
        initialProfile={profile}
        onComplete={(updatedProfile) => {
          const finalProfile = { ...updatedProfile, onboardingCompleted: true };
          setProfile(finalProfile);
          persistState({ profile: finalProfile });
          showToast('Profile saved! Welcome to PathPilot AI.');
          setActiveView('dashboard');
        }}
        onBack={() => setActiveView('landing')}
      />
    );
  }

  // ============================================================================
  // RENDER: MAIN SAAS SHELL (SIDEBAR + TOPBAR + ACTIVE MODULE)
  // ============================================================================
  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 flex font-sans selection:bg-violet-500/30 selection:text-violet-200">
      {/* Ambient Background Glows */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-blue-600/15 rounded-full blur-3xl" />
        <div className="absolute top-1/3 -right-32 w-96 h-96 bg-violet-600/15 rounded-full blur-3xl" />
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900/95 border border-violet-500/40 shadow-2xl shadow-violet-500/20 backdrop-blur-md text-sm text-slate-100 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r border-white/10 bg-[#0a0e1a]/90 backdrop-blur-xl z-20 transition-all duration-300 ${
          sidebarOpen ? 'w-64' : 'w-20'
        }`}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-white/10">
          <button
            onClick={() => setActiveView('landing')}
            className="flex items-center gap-2.5 text-left group"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center shadow-lg shadow-blue-500/25 shrink-0">
              <Rocket className="w-5 h-5 text-white" />
            </div>
            {sidebarOpen && (
              <div>
                <span className="font-bold tracking-tight text-white block leading-none">
                  PATHPILOT <span className="text-blue-400">AI</span>
                </span>
                <span className="text-[10px] text-slate-400 tracking-wider uppercase">CareerOS</span>
              </div>
            )}
          </button>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition"
            title="Toggle Sidebar"
          >
            {sidebarOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-600/25 to-violet-600/25 text-white border border-blue-500/30 shadow-sm'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
                }`}
              >
                <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-blue-400' : ''}`} />
                {sidebarOpen && (
                  <span className="flex-1 text-left truncate">{item.label}</span>
                )}
                {sidebarOpen && item.badge && (
                  <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-md bg-violet-500/20 text-violet-300 border border-violet-500/30">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10">
          <button
            onClick={() => setActiveView('onboarding')}
            className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-violet-500 flex items-center justify-center text-xs font-bold shrink-0">
              {profile.name.charAt(0).toUpperCase()}
            </div>
            {sidebarOpen && (
              <div className="text-left overflow-hidden">
                <p className="text-xs font-semibold text-white truncate">{profile.name}</p>
                <p className="text-[11px] text-slate-400 truncate">{profile.educationLevel}</p>
              </div>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 bg-[#0a0e1a] border-r border-white/10 flex flex-col h-full p-4 z-10">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center">
                  <Rocket className="w-4 h-4 text-white" />
                </div>
                <span className="font-bold text-white">PATHPILOT AI</span>
              </div>
              <button onClick={() => setMobileMenuOpen(false)} className="p-1.5 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="space-y-1.5 flex-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium ${
                      isActive
                        ? 'bg-gradient-to-r from-blue-600/25 to-violet-600/25 text-white border border-blue-500/30'
                        : 'text-slate-400 hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        {/* Topbar */}
        <header className="h-16 border-b border-white/10 bg-[#0a0e1a]/70 backdrop-blur-xl flex items-center justify-between px-4 sm:px-6 sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-semibold text-white">
              {navItems.find((n) => n.id === activeView)?.label || 'Dashboard'}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs text-slate-300">
              <GraduationCap className="w-3.5 h-3.5 text-blue-400" />
              <span>{profile.educationLevel}</span>
            </div>
            <button
              onClick={() => setActiveView('agent')}
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-xs font-semibold text-white shadow-lg shadow-blue-500/20 transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ask Career Agent</span>
              <span className="sm:hidden">Agent</span>
            </button>
          </div>
        </header>

        {/* Active Module View */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeView === 'dashboard' && (
            <DashboardView
              profile={profile}
              roadmap={roadmap}
              roadmapProgress={roadmapProgress}
              projects={projects}
              completedProjectsCount={completedProjectsCount}
              savedOpportunities={savedOpportunities}
              onNavigate={setActiveView}
            />
          )}

          {activeView === 'discovery' && (
            <CareerDiscoveryView
              profile={profile}
              discoveryResult={discoveryResult}
              onSaveResult={(res) => {
                setDiscoveryResult(res);
                persistState({ discoveryResult: res });
                showToast('Career discovery profile updated!');
              }}
            />
          )}

          {activeView === 'roadmap' && (
            <RoadmapView
              profile={profile}
              roadmap={roadmap}
              roadmapProgress={roadmapProgress}
              onUpdateRoadmap={(newRoadmap) => {
                setRoadmap(newRoadmap);
                persistState({ roadmap: newRoadmap });
              }}
              showToast={showToast}
            />
          )}

          {activeView === 'learning' && (
            <LearningHubView
              profile={profile}
              learningPlan={learningPlan}
              onSavePlan={(plan) => {
                setLearningPlan(plan);
                persistState({ learningPlan: plan });
                showToast('Personalized weekly learning plan generated!');
              }}
            />
          )}

          {activeView === 'projects' && (
            <ProjectBuilderView
              profile={profile}
              projects={projects}
              onUpdateProjects={(updated) => {
                setProjects(updated);
                persistState({ projects: updated });
              }}
              showToast={showToast}
            />
          )}

          {activeView === 'opportunities' && (
            <OpportunitiesView
              profile={profile}
              savedIds={savedOpportunities}
              onToggleSave={(id) => {
                const updated = savedOpportunities.includes(id)
                  ? savedOpportunities.filter((x) => x !== id)
                  : [...savedOpportunities, id];
                setSavedOpportunities(updated);
                persistState({ savedOpportunities: updated });
                showToast(
                  savedOpportunities.includes(id) ? 'Removed from saved' : 'Opportunity saved!'
                );
              }}
            />
          )}

          {activeView === 'agent' && (
            <CareerAgentView
              profile={profile}
              roadmap={roadmap}
              projects={projects}
              messages={chatMessages}
              onUpdateMessages={setChatMessages}
            />
          )}
        </main>
      </div>

      {/* Floating Quick-Access Agent Button (when not on agent view) */}
      {activeView !== 'agent' && (
        <button
          onClick={() => setActiveView('agent')}
          className="fixed bottom-6 right-6 z-30 w-14 h-14 rounded-full bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-2xl shadow-violet-600/40 flex items-center justify-center hover:scale-105 transition-transform border border-white/20"
          title="Open PathPilot Career Agent"
        >
          <Bot className="w-6 h-6" />
        </button>
      )}
    </div>
  );
}

// ============================================================================
// 5. MODULE A: LANDING PAGE
// ============================================================================
function LandingPage({ onGetStarted, onExplore, onOpenApp }) {
  const [openFaq, setOpenFaq] = useState(0);

  const faqs = [
    {
      q: 'Who is PathPilot AI built for?',
      a: 'PathPilot AI supports students at every stage: Class 10 completed, Intermediate/Class 12, Undergraduate, Final-year students, and Fresh graduates.',
    },
    {
      q: 'Are the AI career assessments scientifically validated?',
      a: 'No. Our AI Career Discovery provides exploratory, personalized suggestions based on your interests and skills to help you research options—not a clinical or psychometric test.',
    },
    {
      q: 'How does the Career Agent personalize advice?',
      a: 'The PathPilot Career Agent has full context of your education level, academic stream, existing skills, roadmap progress, and career goals.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 font-sans overflow-x-hidden">
      {/* Background Gradients */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-blue-600/15 rounded-full blur-[120px]" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-violet-600/15 rounded-full blur-[120px]" />
      </div>

      {/* Navbar */}
      <header className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center shadow-lg shadow-blue-500/25">
            <Rocket className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="font-bold text-lg tracking-tight text-white">
              PATHPILOT <span className="text-blue-400">AI</span>
            </span>
            <p className="text-[10px] text-slate-400 uppercase tracking-widest">ACE CareerOS</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenApp}
            className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white transition"
          >
            Dashboard
          </button>
          <button
            onClick={onGetStarted}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition"
          >
            Get Started
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-20 lg:pt-20 lg:pb-28 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-medium text-blue-300 mb-6">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Your Future. Your Skills. Your Journey.</span>
        </div>

        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white max-w-4xl mx-auto leading-[1.1]">
          Your Career Is Not a Guess.{' '}
          <span className="bg-gradient-to-r from-blue-400 via-violet-400 to-purple-400 bg-clip-text text-transparent">
            It&apos;s a Journey.
          </span>
        </h1>

        <p className="mt-6 text-base sm:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed">
          Meet your personal AI career companion. Discover your potential, build your skills, find opportunities, and turn your ambitions into reality.
        </p>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
          <button
            onClick={onGetStarted}
            className="w-full sm:w-auto px-8 py-4 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white font-semibold shadow-xl shadow-blue-600/25 flex items-center justify-center gap-2 transition"
          >
            <span>Get Started</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={onExplore}
            className="w-full sm:w-auto px-8 py-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-semibold flex items-center justify-center gap-2 transition"
          >
            <Compass className="w-4 h-4 text-violet-400" />
            <span>Explore Career Paths</span>
          </button>
        </div>

        {/* Animated Career Journey Visualization */}
        <div className="mt-16 max-w-4xl mx-auto p-6 sm:p-8 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-xl shadow-2xl">
          <p className="text-xs uppercase tracking-widest text-slate-400 mb-6">
            One Unified Career Operating System
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {[
              { label: 'Class 10', icon: GraduationCap },
              { label: 'Inter / 12th', icon: BookOpen },
              { label: 'Degree', icon: Layers },
              { label: 'Skills', icon: Cpu },
              { label: 'Projects', icon: Code2 },
              { label: 'Hackathons', icon: Trophy },
              { label: 'Internship', icon: Briefcase },
              { label: 'First Job', icon: Rocket },
            ].map((step, idx) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.label}
                  className="flex flex-col items-center p-3 rounded-xl bg-white/5 border border-white/10 hover:border-blue-500/40 transition group"
                >
                  <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500/20 to-violet-500/20 flex items-center justify-center mb-2 group-hover:scale-110 transition">
                    <Icon className="w-4 h-4 text-blue-400" />
                  </div>
                  <span className="text-xs font-medium text-slate-200">{step.label}</span>
                  <span className="text-[10px] text-slate-500 mt-0.5">Step {idx + 1}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Statistics */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-12 border-y border-white/10">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 text-center">
          {[
            { value: '5 Stages', label: 'Class 10 to Fresh Grad' },
            { value: 'Gemini AI', label: 'Real-Time Career Intelligence' },
            { value: '7 Modules', label: 'End-to-End CareerOS' },
            { value: '100%', label: 'Personalized Roadmaps' },
          ].map((stat) => (
            <div key={stat.label}>
              <div className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-blue-400 to-violet-400 bg-clip-text text-transparent">
                {stat.value}
              </div>
              <div className="text-xs sm:text-sm text-slate-400 mt-1">{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Feature Showcase */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-white">Everything You Need to Succeed</h2>
          <p className="text-slate-400 mt-2">Stop juggling 10 different platforms. PathPilot brings it all together.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              icon: Compass,
              title: 'AI Career Discovery',
              desc: 'Explore career paths tailored to your interests, strengths, and work preferences.',
            },
            {
              icon: Map,
              title: 'Dynamic Career Roadmap',
              desc: 'Step-by-step milestones from your current class to your first job, with progress tracking.',
            },
            {
              icon: Code2,
              title: 'AI Project Builder',
              desc: 'Turn theory into portfolio-ready projects with Gemini-generated architectures and roadmaps.',
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 hover:border-violet-500/40 transition"
              >
                <div className="w-11 h-11 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5 text-blue-400" />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">{feat.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sample Testimonials */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="text-center mb-10">
          <span className="text-xs uppercase tracking-widest text-violet-400">Sample Student Profiles</span>
          <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">Built for Every Student Journey</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              name: 'Riya K. (Sample Profile)',
              role: 'Class 12 MPC Student',
              quote: 'PathPilot helped me compare CS, Data Science, and Design streams clearly before entrance exams.',
            },
            {
              name: 'Karthik V. (Sample Profile)',
              role: '2nd Year B.Tech, Hyderabad',
              quote: 'The Project Builder gave me a complete roadmap for my first AI hackathon project.',
            },
            {
              name: 'Sneha M. (Sample Profile)',
              role: 'Final-Year Graduate',
              quote: 'Having my roadmap, learning plan, and interview prep in one place kept me focused.',
            },
          ].map((t) => (
            <div key={t.name} className="p-6 rounded-2xl bg-white/[0.02] border border-white/10">
              <p className="text-sm text-slate-300 italic mb-4">&ldquo;{t.quote}&rdquo;</p>
              <p className="text-sm font-semibold text-white">{t.name}</p>
              <p className="text-xs text-slate-400">{t.role}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <h2 className="text-2xl font-bold text-white text-center mb-8">Frequently Asked Questions</h2>
        <div className="space-y-3">
          {faqs.map((faq, i) => (
            <div key={i} className="rounded-xl bg-white/[0.03] border border-white/10 overflow-hidden">
              <button
                onClick={() => setOpenFaq(openFaq === i ? -1 : i)}
                className="w-full px-5 py-4 text-left flex items-center justify-between text-sm font-medium text-white"
              >
                <span>{faq.q}</span>
                {openFaq === i ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
              </button>
              {openFaq === i && <div className="px-5 pb-4 text-sm text-slate-400">{faq.a}</div>}
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/10 py-8 text-center text-xs text-slate-500">
        <p>PATHPILOT AI • CareerOS Hackathon Project • ACE Engineering College, Hyderabad</p>
      </footer>
    </div>
  );
}

// ============================================================================
// 6. MODULE B: PERSONALIZED ONBOARDING
// ============================================================================
function OnboardingView({ initialProfile, onComplete, onBack }) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(initialProfile);

  const toggleItem = (field, value) => {
    const current = form[field] || [];
    const updated = current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value];
    setForm({ ...form, [field]: updated });
  };

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-2xl bg-[#0c1122] border border-white/10 rounded-2xl p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <button onClick={onBack} className="text-xs text-slate-400 hover:text-white flex items-center gap-1">
            <ChevronLeft className="w-4 h-4" /> Back
          </button>
          <span className="text-xs font-medium text-blue-400">Step {step} of 3</span>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-1.5 bg-white/10 rounded-full mb-8 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all duration-300"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>

        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-2xl font-bold text-white">Let&apos;s get to know you</h2>
              <p className="text-sm text-slate-400 mt-1">We&apos;ll tailor your entire CareerOS around your background.</p>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-blue-500"
                  placeholder="e.g., Aarav Sharma"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Age (Optional)</label>
                <input
                  type="text"
                  value={form.age}
                  onChange={(e) => setForm({ ...form, age: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-blue-500"
                  placeholder="e.g., 19"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Education Level</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {EDUCATION_LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setForm({ ...form, educationLevel: lvl })}
                    className={`px-3.5 py-2.5 rounded-xl text-left text-sm border transition ${
                      form.educationLevel === lvl
                        ? 'bg-blue-600/20 border-blue-500 text-white'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Current Class / Year</label>
                <input
                  type="text"
                  value={form.currentYear}
                  onChange={(e) => setForm({ ...form, currentYear: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-blue-500"
                  placeholder="e.g., 2nd Year B.Tech"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Academic Stream</label>
                <input
                  type="text"
                  value={form.stream}
                  onChange={(e) => setForm({ ...form, stream: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-blue-500"
                  placeholder="e.g., MPC / CSE / Commerce"
                />
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-2xl font-bold text-white">Your Interests & Skills</h2>
              <p className="text-sm text-slate-400 mt-1">Select what excites you and what you already know.</p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-2">Interests</label>
              <div className="flex flex-wrap gap-2">
                {['AI & Machine Learning', 'Full-Stack Web', 'UI/UX Design', 'Cybersecurity', 'Data Science', 'Product Management', 'Robotics', 'Finance'].map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleItem('interests', item)}
                    className={`px-3 py-1.5 rounded-full text-xs border transition ${
                      form.interests.includes(item)
                        ? 'bg-violet-600/30 border-violet-400 text-white'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-2">Existing Skills</label>
              <div className="flex flex-wrap gap-2">
                {['Python', 'JavaScript', 'React', 'Java', 'C++', 'SQL', 'Figma', 'Git', 'Communication', 'Public Speaking'].map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => toggleItem('existingSkills', skill)}
                    className={`px-3 py-1.5 rounded-full text-xs border transition ${
                      form.existingSkills.includes(skill)
                        ? 'bg-blue-600/30 border-blue-400 text-white'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {skill}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-2xl font-bold text-white">Your Goals & Learning Style</h2>
              <p className="text-sm text-slate-400 mt-1">Almost done! Tell us where you want to go.</p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Career Aspiration</label>
              <input
                type="text"
                disabled={form.undecidedCareer}
                value={form.undecidedCareer ? "I don't know what career I want yet" : form.careerAspiration}
                onChange={(e) => setForm({ ...form, careerAspiration: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-blue-500 disabled:opacity-50"
                placeholder="e.g., AI Engineer, Product Designer"
              />
              <label className="flex items-center gap-2 mt-2.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.undecidedCareer}
                  onChange={(e) => setForm({ ...form, undecidedCareer: e.target.checked })}
                  className="rounded border-white/20 bg-white/5 text-blue-500"
                />
                <span>I don&apos;t know what career I want yet (PathPilot AI will help!)</span>
              </label>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Preferred Learning Style</label>
                <select
                  value={form.learningStyle}
                  onChange={(e) => setForm({ ...form, learningStyle: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#11172a] border border-white/10 text-sm text-white focus:outline-none focus:border-blue-500"
                >
                  <option>Hands-on Projects & Visuals</option>
                  <option>Video Courses & Tutorials</option>
                  <option>Reading Docs & Books</option>
                  <option>Peer Learning & Hackathons</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Available Study Time</label>
                <select
                  value={form.studyTime}
                  onChange={(e) => setForm({ ...form, studyTime: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#11172a] border border-white/10 text-sm text-white focus:outline-none focus:border-blue-500"
                >
                  <option>1 hour/day</option>
                  <option>2-3 hours/day</option>
                  <option>4+ hours/day</option>
                  <option>Weekends only</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Career Goals</label>
              <textarea
                rows={3}
                value={form.careerGoals}
                onChange={(e) => setForm({ ...form, careerGoals: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
        )}

        <div className="mt-8 flex justify-between">
          {step > 1 ? (
            <button
              onClick={() => setStep(step - 1)}
              className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-sm font-medium text-slate-300 transition"
            >
              Previous
            </button>
          ) : (
            <div />
          )}
          {step < 3 ? (
            <button
              onClick={() => setStep(step + 1)}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-sm font-semibold text-white hover:from-blue-500 hover:to-violet-500 transition"
            >
              Continue
            </button>
          ) : (
            <button
              onClick={() => onComplete(form)}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-blue-600 text-sm font-semibold text-white shadow-lg shadow-emerald-500/20 transition"
            >
              Launch My CareerOS
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 7. DASHBOARD OVERVIEW
// ============================================================================
function DashboardView({
  profile,
  roadmapProgress,
  projects,
  completedProjectsCount,
  savedOpportunities,
  onNavigate,
}) {
  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-blue-600/20 via-violet-600/20 to-purple-600/10 border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">
            Welcome back, {profile.name.split(' ')[0]} 👋
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            {profile.currentYear} • Target: <span className="text-blue-300 font-medium">{profile.undecidedCareer ? 'Exploring Paths' : profile.careerAspiration}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onNavigate('discovery')}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition"
          >
            Run AI Discovery
          </button>
          <button
            onClick={() => onNavigate('roadmap')}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition"
          >
            View Roadmap
          </button>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Roadmap Progress', value: `${roadmapProgress}%`, icon: Map, color: 'text-blue-400' },
          { label: 'Skills Mastered', value: profile.existingSkills.length, icon: Cpu, color: 'text-violet-400' },
          { label: 'Projects Tracked', value: `${completedProjectsCount}/${projects.length}`, icon: Code2, color: 'text-emerald-400' },
          { label: 'Saved Opportunities', value: savedOpportunities.length, icon: Trophy, color: 'text-amber-400' },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="p-5 rounded-2xl bg-white/[0.03] border border-white/10">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs text-slate-400">{stat.label}</span>
                <Icon className={`w-4 h-4 ${stat.color}`} />
              </div>
              <div className="text-2xl font-bold text-white">{stat.value}</div>
            </div>
          );
        })}
      </div>

      {/* Recharts Analytics */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10">
          <h3 className="text-sm font-semibold text-white mb-4">Skill Growth & Learning Velocity</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={SKILL_GROWTH_DATA}>
                <defs>
                  <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '12px' }}
                />
                <Area type="monotone" dataKey="score" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorScore)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10">
          <h3 className="text-sm font-semibold text-white mb-4">Career Readiness Radar</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="75%" data={READINESS_RADAR_DATA}>
                <PolarGrid stroke="rgba(255,255,255,0.1)" />
                <PolarAngleAxis dataKey="subject" stroke="#94a3b8" fontSize={11} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="transparent" />
                <Radar name="Readiness" dataKey="A" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.35} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '12px' }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 8. MODULE C: AI CAREER DISCOVERY
// ============================================================================
function CareerDiscoveryView({ profile, discoveryResult, onSaveResult }) {
  const [answers, setAnswers] = useState({
    problemSolving: 'Building software & automating tasks',
    creativity: 'Designing intuitive user experiences',
    workEnvironment: 'Fast-paced startup or product team',
    techInterest: 'AI, Web Apps, and Developer Tools',
    communication: 'Collaborating in small teams & pitching ideas',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleAnalyze = async () => {
    setLoading(true);
    setError('');
    try {
      const schema = {
        type: 'OBJECT',
        properties: {
          interestProfile: { type: 'STRING' },
          careers: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                title: { type: 'STRING' },
                matchReason: { type: 'STRING' },
                qualifications: { type: 'STRING' },
                requiredSkills: { type: 'ARRAY', items: { type: 'STRING' } },
                opportunities: { type: 'STRING' },
                alternatives: { type: 'STRING' },
                nextSteps: { type: 'STRING' },
              },
            },
          },
        },
      };

      const prompt = `Analyze this student's profile and assessment answers to suggest 3 tailored career paths:
      Education: ${profile.educationLevel} (${profile.stream})
      Existing Skills: ${profile.existingSkills.join(', ')}
      Assessment:
      - Problem solving: ${answers.problemSolving}
      - Creativity: ${answers.creativity}
      - Work environment: ${answers.workEnvironment}
      - Tech interest: ${answers.techInterest}
      - Communication: ${answers.communication}`;

      const res = await callGeminiAPI({
        prompt,
        systemInstruction: 'You are an expert career counselor. Provide exploratory, encouraging, and practical career suggestions.',
        responseSchema: schema,
      });
      onSaveResult(res);
    } catch (err) {
      setError('Could not connect to Gemini AI right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Exploratory Disclaimer */}
      <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-xs text-amber-200">
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <p>
          <strong>Exploratory Guidance Only:</strong> This AI Career Discovery assessment is not a scientifically validated psychometric or aptitude test. Use these suggestions as a starting point for research.
        </p>
      </div>

      {/* Assessment Form */}
      <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Compass className="w-5 h-5 text-blue-400" />
          AI Career Discovery Assessment
        </h2>
        <div className="grid md:grid-cols-2 gap-4">
          {[
            { key: 'problemSolving', label: 'How do you enjoy solving problems?' },
            { key: 'creativity', label: 'How do you express creativity?' },
            { key: 'workEnvironment', label: 'Preferred work environment?' },
            { key: 'techInterest', label: 'Which technologies excite you most?' },
            { key: 'communication', label: 'Communication & teamwork preference?' },
          ].map((q) => (
            <div key={q.key}>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">{q.label}</label>
              <input
                type="text"
                value={answers[q.key]}
                onChange={(e) => setAnswers({ ...answers, [q.key]: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          ))}
        </div>
        {error && <p className="text-xs text-rose-400">{error}</p>}
        <button
          onClick={handleAnalyze}
          disabled={loading}
          className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-50 transition"
        >
          {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>{loading ? 'Analyzing with Gemini AI...' : 'Discover My Career Paths'}</span>
        </button>
      </div>

      {/* Results */}
      {discoveryResult && (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-blue-600/10 border border-blue-500/30">
            <h3 className="text-sm font-semibold text-blue-300 mb-1">Your Interest Profile</h3>
            <p className="text-sm text-slate-200">{discoveryResult.interestProfile}</p>
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            {discoveryResult.careers?.map((c, idx) => (
              <div key={idx} className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col justify-between space-y-4">
                <div>
                  <h4 className="text-lg font-bold text-white mb-2">{c.title}</h4>
                  <p className="text-xs text-slate-300 mb-3">{c.matchReason}</p>
                  <div className="space-y-2 text-xs text-slate-400">
                    <p><strong className="text-slate-200">Qualifications:</strong> {c.qualifications}</p>
                    <p><strong className="text-slate-200">Opportunities:</strong> {c.opportunities}</p>
                    <p><strong className="text-slate-200">Alternatives:</strong> {c.alternatives}</p>
                    <p><strong className="text-slate-200">Next Steps:</strong> {c.nextSteps}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
                  {c.requiredSkills?.map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded-md bg-violet-500/20 text-violet-300 text-[11px]">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 9. MODULE D: PERSONALIZED CAREER ROADMAP
// ============================================================================
function RoadmapView({ profile, roadmap, roadmapProgress, onUpdateRoadmap, showToast }) {
  const [loading, setLoading] = useState(false);

  const toggleMilestone = (id) => {
    const updated = roadmap.map((m) => (m.id === id ? { ...m, completed: !m.completed } : m));
    onUpdateRoadmap(updated);
  };

  const generateAIRoadmap = async () => {
    setLoading(true);
    try {
      const schema = {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING' },
            description: { type: 'STRING' },
            skills: { type: 'ARRAY', items: { type: 'STRING' } },
            resources: { type: 'ARRAY', items: { type: 'STRING' } },
            timeline: { type: 'STRING' },
          },
        },
      };
      const prompt = `Generate a 5-step personalized career roadmap for a ${profile.educationLevel} student in ${profile.stream} aiming for ${profile.careerAspiration}.`;
      const res = await callGeminiAPI({ prompt, responseSchema: schema });
      const formatted = res.map((item, i) => ({
        id: `ai-m-${Date.now()}-${i}`,
        ...item,
        completed: false,
      }));
      onUpdateRoadmap(formatted);
      showToast('AI Roadmap generated!');
    } catch (e) {
      showToast('Could not generate roadmap. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-white/[0.03] border border-white/10">
        <div>
          <h2 className="text-lg font-bold text-white">Your Career Roadmap</h2>
          <p className="text-xs text-slate-400 mt-0.5">Overall Completion: {roadmapProgress}%</p>
        </div>
        <button
          onClick={generateAIRoadmap}
          disabled={loading}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-xs font-semibold text-white flex items-center gap-2 disabled:opacity-50"
        >
          {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>{loading ? 'Generating...' : 'Regenerate with Gemini AI'}</span>
        </button>
      </div>

      {/* Vertical Timeline */}
      <div className="relative pl-6 sm:pl-8 space-y-6 before:content-[''] before:absolute before:left-2.5 sm:before:left-3.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-white/10">
        {roadmap.map((m) => (
          <div key={m.id} className="relative">
            <button
              onClick={() => toggleMilestone(m.id)}
              className={`absolute -left-6 sm:-left-8 top-1 w-6 h-6 rounded-full flex items-center justify-center border transition ${
                m.completed
                  ? 'bg-emerald-500 border-emerald-400 text-white'
                  : 'bg-[#0a0e1a] border-white/30 text-slate-400 hover:border-blue-400'
              }`}
            >
              {m.completed ? <Check className="w-3.5 h-3.5" /> : <Circle className="w-3 h-3" />}
            </button>

            <div className={`p-5 rounded-2xl border transition ${
              m.completed ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-white/[0.03] border-white/10'
            }`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <h3 className={`font-bold text-base ${m.completed ? 'text-emerald-300 line-through' : 'text-white'}`}>
                  {m.title}
                </h3>
                <span className="text-xs px-2.5 py-1 rounded-full bg-white/5 text-slate-300 border border-white/10">
                  {m.timeline}
                </span>
              </div>
              <p className="text-sm text-slate-300 mb-3">{m.description}</p>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {m.skills?.map((s) => (
                  <span key={s} className="px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-300 text-xs">
                    {s}
                  </span>
                ))}
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-white/10">
                <span className="text-xs text-slate-400">Resources: {m.resources?.join(' • ')}</span>
                <button
                  onClick={() => toggleMilestone(m.id)}
                  className="text-xs font-medium text-blue-400 hover:text-blue-300"
                >
                  {m.completed ? 'Mark Incomplete' : 'Mark Completed'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 10. MODULE E: AI LEARNING HUB
// ============================================================================
function LearningHubView({ profile, learningPlan, onSavePlan }) {
  const [loading, setLoading] = useState(false);

  const handleGeneratePlan = async () => {
    setLoading(true);
    try {
      const schema = {
        type: 'OBJECT',
        properties: {
          focusArea: { type: 'STRING' },
          weeklySchedule: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                day: { type: 'STRING' },
                topic: { type: 'STRING' },
                task: { type: 'STRING' },
              },
            },
          },
          codingChallenge: { type: 'STRING' },
        },
      };
      const prompt = `Create a personalized 5-day weekly learning plan for a ${profile.educationLevel} student with ${profile.studyTime} available, learning style "${profile.learningStyle}", aiming for ${profile.careerAspiration}.`;
      const res = await callGeminiAPI({ prompt, responseSchema: schema });
      onSavePlan(res);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-2xl bg-gradient-to-r from-violet-600/20 to-blue-600/20 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">AI Learning Hub</h2>
          <p className="text-xs text-slate-300 mt-1">
            Tailored to your {profile.studyTime} schedule & {profile.learningStyle} style.
          </p>
        </div>
        <button
          onClick={handleGeneratePlan}
          disabled={loading}
          className="px-5 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-xs font-semibold text-white flex items-center gap-2 shadow-lg shadow-blue-500/25 disabled:opacity-50"
        >
          {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>{loading ? 'Creating Plan...' : 'Create My Learning Plan'}</span>
        </button>
      </div>

      {learningPlan ? (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10">
            <span className="text-xs text-blue-400 font-semibold uppercase">Weekly Focus</span>
            <h3 className="text-base font-bold text-white mt-1">{learningPlan.focusArea}</h3>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {learningPlan.weeklySchedule?.map((item, idx) => (
              <div key={idx} className="p-4 rounded-xl bg-white/[0.03] border border-white/10">
                <span className="text-xs font-semibold text-violet-400">{item.day}</span>
                <h4 className="text-sm font-bold text-white mt-1">{item.topic}</h4>
                <p className="text-xs text-slate-400 mt-2">{item.task}</p>
              </div>
            ))}
          </div>
          <div className="p-5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
            <h4 className="text-xs font-semibold text-emerald-300 uppercase mb-1">Weekly Coding Challenge</h4>
            <p className="text-sm text-slate-200">{learningPlan.codingChallenge}</p>
          </div>
        </div>
      ) : (
        <div className="p-10 rounded-2xl bg-white/[0.02] border border-dashed border-white/15 text-center">
          <BookOpen className="w-8 h-8 text-slate-500 mx-auto mb-3" />
          <p className="text-sm text-slate-300">Click &ldquo;Create My Learning Plan&rdquo; to generate your personalized weekly schedule.</p>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 11. MODULE F: PROJECT BUILDER
// ============================================================================
function ProjectBuilderView({ profile, projects, onUpdateProjects, showToast }) {
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [category, setCategory] = useState('AI & Web App');
  const [loading, setLoading] = useState(false);

  const generateProject = async () => {
    setLoading(true);
    try {
      const schema = {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' },
          problemStatement: { type: 'STRING' },
          whyItMatters: { type: 'STRING' },
          technologies: { type: 'ARRAY', items: { type: 'STRING' } },
          roadmap: { type: 'ARRAY', items: { type: 'STRING' } },
          features: { type: 'ARRAY', items: { type: 'STRING' } },
          expectedOutcome: { type: 'STRING' },
          portfolioDescription: { type: 'STRING' },
        },
      };
      const prompt = `Generate a ${difficulty} level ${category} project idea for a student with skills: ${profile.existingSkills.join(', ')}.`;
      const res = await callGeminiAPI({ prompt, responseSchema: schema });
      const newProj = {
        id: `proj-${Date.now()}`,
        ...res,
        difficulty,
        status: 'In Progress',
        githubUrl: '',
      };
      onUpdateProjects([newProj, ...projects]);
      showToast('New project blueprint generated & saved!');
    } catch (e) {
      showToast('Failed to generate project.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const toggleStatus = (id) => {
    onUpdateProjects(
      projects.map((p) =>
        p.id === id ? { ...p, status: p.status === 'Completed' ? 'In Progress' : 'Completed' } : p
      )
    );
  };

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Code2 className="w-5 h-5 text-violet-400" />
          AI Project Builder
        </h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-[#11172a] border border-white/10 text-sm text-white"
          >
            <option>Beginner</option>
            <option>Intermediate</option>
            <option>Advanced</option>
          </select>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-[#11172a] border border-white/10 text-sm text-white"
          >
            <option>AI & Web App</option>
            <option>Data Science & Analytics</option>
            <option>Mobile App</option>
            <option>Developer Tool</option>
          </select>
          <button
            onClick={generateProject}
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-sm font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{loading ? 'Building...' : 'Generate Project'}</span>
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {projects.map((p) => (
          <div key={p.id} className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-base font-bold text-white">{p.title}</h3>
              <button
                onClick={() => toggleStatus(p.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                  p.status === 'Completed'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                }`}
              >
                {p.status}
              </button>
            </div>
            <p className="text-xs text-slate-300">{p.problemStatement}</p>
            <div className="flex flex-wrap gap-1.5">
              {p.technologies?.map((t) => (
                <span key={t} className="px-2 py-0.5 rounded-md bg-white/5 text-slate-300 text-[11px]">
                  {t}
                </span>
              ))}
            </div>
            <div className="pt-2 border-t border-white/10 flex items-center gap-2">
              <Github className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={p.githubUrl || ''}
                onChange={(e) =>
                  onUpdateProjects(projects.map((x) => (x.id === p.id ? { ...x, githubUrl: e.target.value } : x)))
                }
                placeholder="Paste GitHub repository URL..."
                className="w-full bg-transparent text-xs text-slate-300 focus:outline-none"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 12. MODULE G: OPPORTUNITY DISCOVERY
// ============================================================================
function OpportunitiesView({ savedIds, onToggleSave }) {
  const [typeFilter, setTypeFilter] = useState('All');
  const [modeFilter, setModeFilter] = useState('All');

  const types = ['All', 'Hackathons', 'Buildathons', 'Internships', 'Scholarships', 'Coding competitions', 'Workshops', 'Fellowships'];

  const filtered = DEMO_OPPORTUNITIES.filter((opp) => {
    const matchType = typeFilter === 'All' || opp.type === typeFilter;
    const matchMode = modeFilter === 'All' || opp.mode.toLowerCase().includes(modeFilter.toLowerCase());
    return matchType && matchMode;
  });

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/30 text-xs text-blue-200">
        <strong>Demonstration Data:</strong> These opportunities are curated sample entries for demonstration purposes.
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {types.map((t) => (
          <button
            key={t}
            onClick={() => setTypeFilter(t)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
              typeFilter === t
                ? 'bg-blue-600 text-white'
                : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            {t}
          </button>
        ))}
        <select
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value)}
          className="ml-auto px-3 py-1.5 rounded-xl bg-[#11172a] border border-white/10 text-xs text-white"
        >
          <option value="All">All Modes</option>
          <option value="Online">Online</option>
          <option value="Offline">Offline</option>
          <option value="Hybrid">Hybrid</option>
        </select>
      </div>

      {/* Cards */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((opp) => {
          const isSaved = savedIds.includes(opp.id);
          return (
            <div key={opp.id} className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="px-2 py-0.5 rounded-md bg-violet-500/20 text-violet-300 text-[10px] font-semibold">
                    {opp.type}
                  </span>
                  <button onClick={() => onToggleSave(opp.id)} className="text-slate-400 hover:text-amber-400">
                    {isSaved ? <BookmarkCheck className="w-4 h-4 text-amber-400" /> : <Bookmark className="w-4 h-4" />}
                  </button>
                </div>
                <h3 className="text-base font-bold text-white">{opp.name}</h3>
                <p className="text-xs text-slate-400 mt-0.5">{opp.organizer}</p>
                <p className="text-xs text-slate-300 mt-3">{opp.description}</p>
              </div>
              <div className="space-y-2 pt-3 border-t border-white/10 text-xs text-slate-400">
                <div className="flex justify-between">
                  <span>Deadline: {opp.deadline}</span>
                  <span>{opp.mode}</span>
                </div>
                <a
                  href={opp.link}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white font-medium flex items-center justify-center gap-1.5 transition"
                >
                  <span>Apply / Details</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// 13. MODULE H: PATHPILOT CAREER AGENT
// ============================================================================
function CareerAgentView({ profile, roadmap, projects, messages, onUpdateMessages }) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (textOverride) => {
    const query = (textOverride || input).trim();
    if (!query || loading) return;

    const userMsg = { id: `u-${Date.now()}`, role: 'user', text: query };
    const updated = [...messages, userMsg];
    onUpdateMessages(updated);
    setInput('');
    setLoading(true);

    try {
      const systemContext = `You are PathPilot Career Agent, an elite AI career companion.
      Student Profile: ${profile.name}, ${profile.educationLevel} (${profile.currentYear}), Stream: ${profile.stream}.
      Skills: ${profile.existingSkills.join(', ')}.
      Goal: ${profile.careerAspiration}.
      Roadmap Progress: ${roadmap.filter((m) => m.completed).length}/${roadmap.length} milestones completed.
      Projects: ${projects.map((p) => p.title).join(', ')}.
      Give concise, actionable, encouraging advice tailored to this student.`;

      const reply = await callGeminiAPI({
        prompt: query,
        systemInstruction: systemContext,
      });

      onUpdateMessages([...updated, { id: `a-${Date.now()}`, role: 'assistant', text: reply }]);
    } catch (e) {
      onUpdateMessages([
        ...updated,
        { id: `err-${Date.now()}`, role: 'assistant', text: 'I encountered a temporary connection issue. Please try asking again!' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-10rem)] rounded-2xl bg-white/[0.03] border border-white/10 overflow-hidden">
      <div className="p-4 border-b border-white/10 flex items-center gap-3 bg-[#0a0e1a]/60">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center">
          <Bot className="w-5 h-5 text-white" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-white">PathPilot Career Agent</h2>
          <p className="text-[11px] text-emerald-400">Context-Aware • Powered by Gemini AI</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] sm:max-w-[75%] px-4 py-3 rounded-2xl text-sm whitespace-pre-wrap leading-relaxed ${
                m.role === 'user'
                  ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white'
                  : 'bg-white/5 border border-white/10 text-slate-200'
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-xs text-slate-400 flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>PathPilot is thinking...</span>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="p-3 border-t border-white/10 bg-[#0a0e1a]/60 space-y-2">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[
            'What should I learn this week?',
            'Review my roadmap',
            'Suggest a hackathon pitch',
            'Mock interview question',
          ].map((chip) => (
            <button
              key={chip}
              onClick={() => sendMessage(chip)}
              className="px-3 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300 whitespace-nowrap transition"
            >
              {chip}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
            placeholder="Ask PathPilot anything about your career..."
            className="flex-1 px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-blue-500"
          />
          <button
            onClick={() => sendMessage()}
            disabled={loading || !input.trim()}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50 transition"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}