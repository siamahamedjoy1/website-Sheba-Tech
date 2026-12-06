import React, { useState, useRef } from 'react';
import {
  motion,
  AnimatePresence,
  MotionConfig,
  useMotionValue,
  useSpring,
  useTransform,
  useReducedMotion,
} from 'motion/react';
import {
  Lock,
  User,
  Phone,
  Loader2,
  AlertCircle,
  Eye,
  EyeOff,
  UserPlus,
  LogIn,
  Clock,
  ShieldCheck,
  KeyRound,
  ArrowRight,
  Layers,
} from 'lucide-react';
import {
  registerAdminAccount,
  loginAdminAccount,
  AdminAuthError,
} from '../../firebase/shebatechService';
import { ShebaTechUserAdmin } from '../../types/shebatech';

type AuthPageView = 'login' | 'signup';

interface AdminLoginProps {
  lang: 'bn' | 'en';
  onToggleLang?: (lang: 'bn' | 'en') => void;
  onLogin: (admin: ShebaTechUserAdmin, sessionToken: string) => void;
}

/**
 * Interactive 3D Isometric Glass + Violet Cube Cluster (Web3 / SaaS aesthetic)
 * Built with CSS preserve-3d geometry + Framer Motion spring levitation.
 */
function IsometricCubeCluster({
  authView,
  rotateX,
  rotateY,
}: {
  authView: AuthPageView;
  rotateX: any;
  rotateY: any;
}) {
  const prefersReducedMotion = useReducedMotion();

  const renderCube = ({
    size,
    x,
    y,
    z,
    variant,
    floatDelay = 0,
    floatAmp = 8,
  }: {
    size: number;
    x: number;
    y: number;
    z: number;
    variant: 'violet' | 'pearl' | 'glass';
    floatDelay?: number;
    floatAmp?: number;
  }) => {
    const half = size / 2;
    const faceStyles: Record<'violet' | 'pearl' | 'glass', {
      front: string;
      back: string;
      right: string;
      left: string;
      top: string;
      bottom: string;
      radius: string;
    }> = {
      violet: {
        front: 'linear-gradient(155deg, #9333EA 0%, #7C3AED 55%, #5B21B6 100%)',
        back: '#4C1D95',
        right: 'linear-gradient(160deg, #7C3AED 0%, #5B21B6 100%)',
        left: 'linear-gradient(160deg, #A855F7 0%, #7C3AED 100%)',
        top: 'linear-gradient(135deg, #E9D5FF 0%, #C084FC 45%, #9333EA 100%)',
        bottom: '#3B0764',
        radius: '14px',
      },
      pearl: {
        front: 'linear-gradient(160deg, #FFFFFF 0%, #F1F5F9 100%)',
        back: '#CBD5E1',
        right: 'linear-gradient(160deg, #E2E8F0 0%, #CBD5E1 100%)',
        left: 'linear-gradient(160deg, #FFFFFF 0%, #E2E8F0 100%)',
        top: 'linear-gradient(135deg, #FFFFFF 0%, #F8FAFC 100%)',
        bottom: '#CBD5E1',
        radius: '12px',
      },
      glass: {
        front: 'linear-gradient(155deg, rgba(255,255,255,0.52) 0%, rgba(226,232,240,0.22) 100%)',
        back: 'rgba(203,213,225,0.25)',
        right: 'linear-gradient(160deg, rgba(226,232,240,0.42) 0%, rgba(196,181,253,0.18) 100%)',
        left: 'linear-gradient(160deg, rgba(255,255,255,0.62) 0%, rgba(241,245,249,0.24) 100%)',
        top: 'linear-gradient(135deg, rgba(255,255,255,0.78) 0%, rgba(233,213,255,0.34) 100%)',
        bottom: 'rgba(148,163,184,0.16)',
        radius: '12px',
      },
    };

    const s = faceStyles[variant];
    const borderCss =
      variant === 'violet'
        ? '1px solid rgba(255, 255, 255, 0.34)'
        : variant === 'glass'
          ? '1px solid rgba(255, 255, 255, 0.78)'
          : '1px solid rgba(203, 213, 225, 0.8)';

    const backdropCss = variant === 'glass' ? 'blur(10px)' : undefined;

    return (
      <motion.div
        animate={
          prefersReducedMotion
            ? undefined
            : {
                y: [0, -floatAmp, 0],
              }
        }
        transition={{
          duration: 4.8 + floatDelay,
          repeat: Infinity,
          ease: 'easeInOut',
          delay: floatDelay,
        }}
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: size,
          height: size,
          marginLeft: -half + x,
          marginTop: -half + y,
          transformStyle: 'preserve-3d',
          transform: `translateZ(${z}px)`,
        }}
      >
        {/* Front */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: s.radius,
            background: s.front,
            border: borderCss,
            backdropFilter: backdropCss,
            WebkitBackdropFilter: backdropCss,
            boxShadow:
              variant === 'violet'
                ? 'inset 0 1px 1px rgba(255,255,255,0.45)'
                : 'inset 0 1px 2px rgba(255,255,255,0.8)',
            transform: `translateZ(${half}px)`,
          }}
        />
        {/* Back */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: s.radius,
            background: s.back,
            border: borderCss,
            transform: `rotateY(180deg) translateZ(${half}px)`,
          }}
        />
        {/* Right */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: s.radius,
            background: s.right,
            border: borderCss,
            backdropFilter: backdropCss,
            WebkitBackdropFilter: backdropCss,
            transform: `rotateY(90deg) translateZ(${half}px)`,
          }}
        />
        {/* Left */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: s.radius,
            background: s.left,
            border: borderCss,
            backdropFilter: backdropCss,
            WebkitBackdropFilter: backdropCss,
            transform: `rotateY(-90deg) translateZ(${half}px)`,
          }}
        />
        {/* Top */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: s.radius,
            background: s.top,
            border: borderCss,
            backdropFilter: backdropCss,
            WebkitBackdropFilter: backdropCss,
            boxShadow:
              variant === 'violet'
                ? 'inset 0 0 14px rgba(255,255,255,0.4)'
                : 'inset 0 0 10px rgba(255,255,255,0.85)',
            transform: `rotateX(90deg) translateZ(${half}px)`,
          }}
        />
        {/* Bottom */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: s.radius,
            background: s.bottom,
            transform: `rotateX(-90deg) translateZ(${half}px)`,
          }}
        />
      </motion.div>
    );
  };

  return (
    <div className="relative h-56 sm:h-64 w-full select-none pointer-events-none flex items-end justify-center overflow-hidden">
      {/* Ambient Lavender Radial Glow Behind Cluster */}
      <div
        className="absolute -bottom-10 right-2 w-72 h-72 rounded-full blur-3xl opacity-65"
        style={{
          background:
            'radial-gradient(circle, rgba(139,92,246,0.28) 0%, rgba(196,181,253,0.12) 48%, transparent 72%)',
        }}
      />
      <div
        className="absolute bottom-2 left-10 w-44 h-12 rounded-full blur-xl opacity-45"
        style={{
          background: 'radial-gradient(ellipse, rgba(109,40,217,0.34) 0%, transparent 70%)',
        }}
      />

      {/* Interactive Isometric 3D Scene */}
      <motion.div
        style={
          prefersReducedMotion
            ? { perspective: 1000 }
            : {
                perspective: 1000,
                rotateX,
                rotateY,
              }
        }
        className="relative w-72 h-56 preserve-3d flex items-center justify-center"
      >
        <motion.div
          animate={
            prefersReducedMotion
              ? { rotateX: -28, rotateY: 38 }
              : {
                  rotateX: authView === 'login' ? -27 : -24,
                  rotateY: authView === 'login' ? [36, 44, 36] : [48, 56, 48],
                }
          }
          transition={{
            rotateX: { type: 'spring', stiffness: 120, damping: 20 },
            rotateY: {
              duration: 12,
              repeat: Infinity,
              ease: 'easeInOut',
            },
          }}
          className="relative w-full h-full preserve-3d"
        >
          {/* Back-Top Pearl Matte Cube */}
          {renderCube({
            size: 74,
            x: 24,
            y: -26,
            z: -48,
            variant: 'pearl',
            floatDelay: 0.4,
            floatAmp: 6,
          })}

          {/* Back-Right Frosted Glass Cube */}
          {renderCube({
            size: 70,
            x: 52,
            y: 32,
            z: -28,
            variant: 'glass',
            floatDelay: 1.1,
            floatAmp: 7,
          })}

          {/* Lower-Left Frosted Glass Base Cube */}
          {renderCube({
            size: 68,
            x: -30,
            y: 54,
            z: -8,
            variant: 'glass',
            floatDelay: 0.8,
            floatAmp: 5,
          })}

          {/* Hero Primary Glowing Violet 3D Cube */}
          {renderCube({
            size: 86,
            x: -26,
            y: -8,
            z: 28,
            variant: 'violet',
            floatDelay: 0,
            floatAmp: 9,
          })}

          {/* Front-Right Accent Frosted Glass Cube */}
          {renderCube({
            size: 64,
            x: 34,
            y: 44,
            z: 36,
            variant: 'glass',
            floatDelay: 1.7,
            floatAmp: 8,
          })}
        </motion.div>
      </motion.div>
    </div>
  );
}

export function AdminLogin({ lang, onToggleLang, onLogin }: AdminLoginProps) {
  const prefersReducedMotion = useReducedMotion();
  const [authView, setAuthView] = useState<AuthPageView>('login');

  // Login state
  const [loginMobile, setLoginMobile] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Signup state
  const [signupName, setSignupName] = useState('');
  const [signupMobile, setSignupMobile] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirm, setSignupConfirm] = useState('');
  const [showSignupPass, setShowSignupPass] = useState(false);
  const [showSignupConfirm, setShowSignupConfirm] = useState(false);

  // Feedback & banners
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingNotice, setPendingNotice] = useState<{
    title: string;
    detail: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 3D Stage mouse tracking (subtle & high-precision)
  const stageRef = useRef<HTMLDivElement | null>(null);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const springConfig = { stiffness: 150, damping: 24, mass: 0.6 };
  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);

  const cardRotateX = useTransform(smoothY, [-0.5, 0.5], [2.8, -2.8]);
  const cardRotateY = useTransform(smoothX, [-0.5, 0.5], [-3.2, 3.2]);
  const cubeRotateX = useTransform(smoothY, [-0.5, 0.5], [8, -8]);
  const cubeRotateY = useTransform(smoothX, [-0.5, 0.5], [-10, 10]);

  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(nx);
    mouseY.set(ny);
  };

  const handleStageMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const switchPage = (target: AuthPageView) => {
    setAuthView(target);
    setErrorMsg(null);
    if (target === 'signup') {
      setPendingNotice(null);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setPendingNotice(null);

    const trimmedName = signupName.trim();
    const trimmedMobile = signupMobile.trim();

    if (trimmedName.length < 2) {
      setErrorMsg(
        lang === 'bn'
          ? 'অনুগ্রহ করে কমপক্ষে ২ অক্ষরের পূর্ণ নাম লিখুন।'
          : 'Please enter your full name (at least 2 characters).'
      );
      return;
    }
    if (trimmedMobile.replace(/[^0-9]/g, '').length < 6) {
      setErrorMsg(
        lang === 'bn'
          ? 'অনুগ্রহ করে সঠিক মোবাইল নাম্বার দিন (যেমন: 017XXXXXXXX)।'
          : 'Please enter a valid mobile number (e.g. 017XXXXXXXX).'
      );
      return;
    }
    if (signupPassword.length < 6) {
      setErrorMsg(
        lang === 'bn'
          ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'
          : 'Password must be at least 6 characters long.'
      );
      return;
    }
    if (signupPassword !== signupConfirm) {
      setErrorMsg(
        lang === 'bn'
          ? 'পাসওয়ার্ড ও নিশ্চিত পাসওয়ার্ড মিলছে না।'
          : 'Passwords do not match.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await registerAdminAccount({
        name: trimmedName,
        mobileNumber: trimmedMobile,
        password: signupPassword,
      });

      // Route to Login Page with Joy Agent approval banner
      setLoginMobile(created.userNumber);
      setLoginPassword('');
      setSignupPassword('');
      setSignupConfirm('');
      setSignupName('');
      setSignupMobile('');
      setAuthView('login');
      setPendingNotice({
        title:
          lang === 'bn'
            ? 'সাইনআপ সম্পন্ন হয়েছে — অনুমোদনের অপেক্ষায়'
            : 'Account Created — Awaiting Joy Agent Approval',
        detail:
          lang === 'bn'
            ? 'আপনার তথ্য জয় এজেন্ট সিস্টেমে সংরক্ষিত হয়েছে। জয় এজেন্ট থেকে অনুমোদন পাওয়ার পরই এই মোবাইল নাম্বার ও পাসওয়ার্ড দিয়ে লগইন করতে পারবেন।'
            : 'Your profile has been registered with Joy Agent. Once an administrator approves your access, you can sign in below.',
      });
    } catch (err: unknown) {
      if (err instanceof AdminAuthError) {
        setErrorMsg(err.message);
      } else {
        const raw = err instanceof Error ? err.message : String(err);
        setErrorMsg(
          lang === 'bn'
            ? `সাইনআপ সম্পন্ন করা যায়নি: ${raw}`
            : `Unable to complete signup: ${raw}`
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setPendingNotice(null);

    const trimmedMobile = loginMobile.trim();
    if (!trimmedMobile || !loginPassword) {
      setErrorMsg(
        lang === 'bn'
          ? 'মোবাইল নাম্বার এবং পাসওয়ার্ড উভয়ই দিন।'
          : 'Please enter both mobile number and password.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const { admin, sessionToken } = await loginAdminAccount({
        mobileNumber: trimmedMobile,
        password: loginPassword,
      });

      if (!admin.isApproved) {
        setPendingNotice({
          title:
            lang === 'bn'
              ? 'অ্যাকাউন্ট এখনো অনুমোদিত নয়'
              : 'Account Pending Approval',
          detail:
            lang === 'bn'
              ? 'জয় এজেন্ট সিস্টেমে আপনার অ্যাকাউন্টটি এখনো অনুমোদন দেওয়া হয়নি। অনুমোদনের পর আবার লগইন করুন।'
              : 'Your account is still awaiting approval in Joy Agent. Please try again once approved.',
        });
        return;
      }

      onLogin(admin, sessionToken);
    } catch (err: unknown) {
      if (err instanceof AdminAuthError) {
        if (err.code === 'PENDING_APPROVAL') {
          setPendingNotice({
            title:
              lang === 'bn'
                ? 'অনুমোদন অপেক্ষমাণ'
                : 'Account Awaiting Approval',
            detail:
              lang === 'bn'
                ? 'আপনার মোবাইল নাম্বার ও পাসওয়ার্ড সঠিক, তবে জয় এজেন্ট থেকে এখনো অ্যাকাউন্টটি অনুমোদন করা হয়নি।'
                : 'Your credentials are verified, and your account is currently awaiting approval from Joy Agent.',
          });
        } else {
          setErrorMsg(err.message);
        }
      } else {
        const raw = err instanceof Error ? err.message : String(err);
        setErrorMsg(
          lang === 'bn'
            ? `লগইন যাচাইয়ে সমস্যা হয়েছে: ${raw}`
            : `Authentication failed: ${raw}`
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const isLogin = authView === 'login';

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={stageRef}
        onMouseMove={handleStageMouseMove}
        onMouseLeave={handleStageMouseLeave}
        className="min-h-screen bg-[#EEF2F6] text-slate-900 relative overflow-hidden flex flex-col justify-between selection:bg-violet-200 selection:text-violet-900"
      >
        {/* Subtle Architectural Pearl Canvas & Soft Ambient Light */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <div
            className="absolute inset-0 opacity-60"
            style={{
              backgroundImage:
                'radial-gradient(circle at 18% 20%, rgba(139, 92, 246, 0.08), transparent 42%), radial-gradient(circle at 85% 80%, rgba(124, 58, 237, 0.1), transparent 46%)',
            }}
          />
          <div
            className="absolute inset-0 opacity-[0.35]"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(148, 163, 184, 0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.12) 1px, transparent 1px)',
              backgroundSize: '56px 56px',
            }}
          />
        </div>

        {/* Clean Top Utility Header */}
        <header className="relative z-20 w-full max-w-[1020px] mx-auto px-4 sm:px-6 pt-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#7C3AED] text-white flex items-center justify-center shadow-sm shadow-violet-600/25">
              <Layers className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
              CrewSync HQ
            </span>
          </div>

          {onToggleLang && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-white/90 border border-slate-200/80 shadow-xs text-xs">
              <button
                type="button"
                onClick={() => onToggleLang('bn')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors whitespace-nowrap ${
                  lang === 'bn'
                    ? 'bg-[#7C3AED] text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => onToggleLang('en')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors whitespace-nowrap ${
                  lang === 'en'
                    ? 'bg-[#7C3AED] text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                EN
              </button>
            </div>
          )}
        </header>

        {/* Central 3D Split-Card Auth Stage */}
        <main className="relative z-20 flex-1 w-full max-w-[1020px] mx-auto px-4 sm:px-6 py-6 sm:py-10 flex items-center justify-center perspective-stage">
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 20, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            style={
              prefersReducedMotion
                ? undefined
                : {
                    rotateX: cardRotateX,
                    rotateY: cardRotateY,
                  }
            }
            className="w-full preserve-3d relative"
          >
            {/* Soft Volumetric Floor Shadow */}
            <div
              className="hidden sm:block absolute inset-x-10 -bottom-6 h-12 rounded-full bg-slate-900/10 blur-2xl pointer-events-none"
              style={{ transform: 'translateZ(-28px)' }}
            />

            {/* Main Crisp White Split Card */}
            <div className="relative bg-white border border-slate-200/85 rounded-[26px] shadow-[0_24px_64px_-24px_rgba(15,23,42,0.14),0_8px_24px_-12px_rgba(124,58,237,0.08)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
              {/* LEFT PANEL: Crisp White Auth Form */}
              <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between bg-white">
                <div className="space-y-6">
                  {/* Brand Identity Mark (matches screenshot) */}
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-md bg-gradient-to-tr from-[#7C3AED] to-[#A855F7] text-white flex items-center justify-center shadow-xs">
                      <Layers className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-sm font-bold text-[#7C3AED] tracking-tight">
                      Joy Agent
                    </span>
                  </div>

                  {/* Dynamic Heading & Subtitle */}
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`heading-${authView}`}
                      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-1.5"
                    >
                      <h1 className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-slate-950 text-balance leading-snug">
                        {isLogin
                          ? lang === 'bn'
                            ? 'অ্যাডমিন প্যানেলে প্রবেশ করুন'
                            : 'Sign in to Joy Agent'
                          : lang === 'bn'
                            ? 'নতুন অ্যাকাউন্ট তৈরি করুন'
                            : 'Create Joy Agent Account'}
                      </h1>
                      <p className="text-xs sm:text-[13px] text-slate-500 leading-relaxed">
                        {isLogin
                          ? lang === 'bn'
                            ? 'অনুমোদিত মোবাইল নাম্বার ও পাসওয়ার্ড দিয়ে ড্যাশবোর্ডে প্রবেশ করুন।'
                            : 'Access real-time fleet operations, jobs, and team records.'
                          : lang === 'bn'
                            ? 'জয় এজেন্ট সিস্টেমে তথ্য জমা দিন, অনুমোদনের পর লগইন আনলক হবে।'
                            : 'Register your admin profile for Joy Agent verification.'}
                      </p>
                    </motion.div>
                  </AnimatePresence>

                  {/* Auth Mode Selector Cards (Inspired by screenshot's violet-bordered option cards) */}
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-slate-500">
                      {lang === 'bn' ? 'অ্যাক্সেস মাধ্যম' : 'Access Mode'}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <motion.button
                        whileHover={prefersReducedMotion ? undefined : { y: -1.5 }}
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                        type="button"
                        onClick={() => switchPage('login')}
                        className={`relative text-left p-3.5 rounded-xl border transition-all flex flex-col gap-2 ${
                          isLogin
                            ? 'border-[#7C3AED] bg-[#F5F3FF]/70 ring-1 ring-[#7C3AED]/20'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <LogIn
                          className={`w-4 h-4 ${
                            isLogin ? 'text-[#7C3AED]' : 'text-slate-500'
                          }`}
                        />
                        <div>
                          <div
                            className={`text-xs font-bold ${
                              isLogin ? 'text-slate-950' : 'text-slate-700'
                            }`}
                          >
                            {lang === 'bn' ? 'অ্যাডমিন লগইন' : 'Admin Sign In'}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {lang === 'bn' ? 'আগে থেকেই অ্যাকাউন্ট আছে' : 'Existing account'}
                          </div>
                        </div>
                      </motion.button>

                      <motion.button
                        whileHover={prefersReducedMotion ? undefined : { y: -1.5 }}
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                        type="button"
                        onClick={() => switchPage('signup')}
                        className={`relative text-left p-3.5 rounded-xl border transition-all flex flex-col gap-2 ${
                          !isLogin
                            ? 'border-[#7C3AED] bg-[#F5F3FF]/70 ring-1 ring-[#7C3AED]/20'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <UserPlus
                          className={`w-4 h-4 ${
                            !isLogin ? 'text-[#7C3AED]' : 'text-slate-500'
                          }`}
                        />
                        <div>
                          <div
                            className={`text-xs font-bold ${
                              !isLogin ? 'text-slate-950' : 'text-slate-700'
                            }`}
                          >
                            {lang === 'bn' ? 'নতুন সাইনআপ' : 'Create Account'}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {lang === 'bn' ? 'নতুন অ্যাডমিন রেজিস্ট্রেশন' : 'New admin profile'}
                          </div>
                        </div>
                      </motion.button>
                    </div>
                  </div>

                  {/* Pending Approval Notice */}
                  <AnimatePresence>
                    {isLogin && pendingNotice && (
                      <motion.div
                        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6 }}
                        className="p-3.5 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] text-xs space-y-1"
                      >
                        <div className="flex items-center gap-2 font-bold text-[#5B21B6]">
                          <Clock className="w-4 h-4 shrink-0 text-[#7C3AED]" />
                          <span>{pendingNotice.title}</span>
                        </div>
                        <p className="text-slate-600 leading-relaxed">
                          {pendingNotice.detail}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* 3D Animated Form Pages */}
                  <div className="perspective-stage">
                    <AnimatePresence mode="wait">
                      {isLogin ? (
                        <motion.form
                          key="login-form"
                          onSubmit={handleLoginSubmit}
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, rotateY: -10, x: -14, scale: 0.985 }
                          }
                          animate={{ opacity: 1, rotateY: 0, x: 0, scale: 1 }}
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, rotateY: 10, x: 14, scale: 0.985 }
                          }
                          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                          className="space-y-4 preserve-3d"
                        >
                          <div className="space-y-1.5">
                            <label className="block text-xs font-medium text-slate-600">
                              {lang === 'bn' ? 'মোবাইল নাম্বার' : 'Mobile Number'}
                            </label>
                            <div className="relative">
                              <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="tel"
                                required
                                maxLength={40}
                                autoComplete="tel"
                                value={loginMobile}
                                onChange={(e) => {
                                  setLoginMobile(e.target.value);
                                  setErrorMsg(null);
                                }}
                                placeholder={lang === 'bn' ? 'যেমন: 017XXXXXXXX' : 'e.g. 017XXXXXXXX'}
                                className="w-full h-11 pl-10 pr-3.5 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-sm text-slate-900 font-mono tabular-nums placeholder:text-slate-400 focus:outline-none focus:border-[#7C3AED] focus:ring-4 focus:ring-[#7C3AED]/10 transition-all"
                                autoFocus
                              />
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <label className="block text-xs font-medium text-slate-600">
                              {lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
                            </label>
                            <div className="relative">
                              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type={showLoginPass ? 'text' : 'password'}
                                required
                                maxLength={128}
                                autoComplete="current-password"
                                value={loginPassword}
                                onChange={(e) => {
                                  setLoginPassword(e.target.value);
                                  setErrorMsg(null);
                                }}
                                placeholder={lang === 'bn' ? 'আপনার পাসওয়ার্ড দিন' : 'Enter your password'}
                                className="w-full h-11 pl-10 pr-11 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#7C3AED] focus:ring-4 focus:ring-[#7C3AED]/10 transition-all"
                              />
                              <button
                                type="button"
                                onClick={() => setShowLoginPass((v) => !v)}
                                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                                aria-label={showLoginPass ? 'Hide password' : 'Show password'}
                              >
                                {showLoginPass ? (
                                  <EyeOff className="w-4 h-4" />
                                ) : (
                                  <Eye className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </div>

                          {errorMsg && (
                            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                              <span>{errorMsg}</span>
                            </div>
                          )}

                          {/* Action Buttons matching screenshot layout */}
                          <div className="grid grid-cols-3 gap-3 pt-1">
                            <button
                              type="button"
                              onClick={() => switchPage('signup')}
                              className="col-span-1 h-11 px-3 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap flex items-center justify-center gap-1"
                            >
                              <span>{lang === 'bn' ? 'সাইনআপ' : 'Sign Up'}</span>
                            </button>

                            <motion.button
                              whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                              whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
                              type="submit"
                              disabled={isSubmitting}
                              className="col-span-2 h-11 px-5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 text-white font-semibold text-xs sm:text-sm transition-all shadow-[0_8px_20px_-6px_rgba(124,58,237,0.55)] flex items-center justify-center gap-2 whitespace-nowrap"
                            >
                              {isSubmitting ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <LogIn className="w-4 h-4" />
                              )}
                              <span>
                                {isSubmitting
                                  ? lang === 'bn'
                                    ? 'যাচাই হচ্ছে...'
                                    : 'Verifying...'
                                  : lang === 'bn'
                                    ? 'লগইন করুন'
                                    : 'Sign In'}
                              </span>
                            </motion.button>
                          </div>
                        </motion.form>
                      ) : (
                        <motion.form
                          key="signup-form"
                          onSubmit={handleSignupSubmit}
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, rotateY: 10, x: 14, scale: 0.985 }
                          }
                          animate={{ opacity: 1, rotateY: 0, x: 0, scale: 1 }}
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, rotateY: -10, x: -14, scale: 0.985 }
                          }
                          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                          className="space-y-3.5 preserve-3d"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <label className="block text-xs font-medium text-slate-600">
                                {lang === 'bn' ? 'পূর্ণ নাম' : 'Full Name'}
                              </label>
                              <div className="relative">
                                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="text"
                                  required
                                  maxLength={120}
                                  autoComplete="name"
                                  value={signupName}
                                  onChange={(e) => {
                                    setSignupName(e.target.value);
                                    setErrorMsg(null);
                                  }}
                                  placeholder={lang === 'bn' ? 'আপনার নাম' : 'Your full name'}
                                  className="w-full h-11 pl-10 pr-3 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#7C3AED] focus:ring-4 focus:ring-[#7C3AED]/10 transition-all"
                                  autoFocus
                                />
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <label className="block text-xs font-medium text-slate-600">
                                {lang === 'bn' ? 'মোবাইল নাম্বার' : 'Mobile Number'}
                              </label>
                              <div className="relative">
                                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="tel"
                                  required
                                  maxLength={40}
                                  autoComplete="tel"
                                  value={signupMobile}
                                  onChange={(e) => {
                                    setSignupMobile(e.target.value);
                                    setErrorMsg(null);
                                  }}
                                  placeholder={lang === 'bn' ? '017XXXXXXXX' : '017XXXXXXXX'}
                                  className="w-full h-11 pl-10 pr-3 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-sm text-slate-900 font-mono tabular-nums placeholder:text-slate-400 focus:outline-none focus:border-[#7C3AED] focus:ring-4 focus:ring-[#7C3AED]/10 transition-all"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <label className="block text-xs font-medium text-slate-600">
                                {lang === 'bn' ? 'পাসওয়ার্ড (৬+ অক্ষর)' : 'Password (6+ chars)'}
                              </label>
                              <div className="relative">
                                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type={showSignupPass ? 'text' : 'password'}
                                  required
                                  minLength={6}
                                  maxLength={128}
                                  autoComplete="new-password"
                                  value={signupPassword}
                                  onChange={(e) => {
                                    setSignupPassword(e.target.value);
                                    setErrorMsg(null);
                                  }}
                                  placeholder={lang === 'bn' ? 'নতুন পাসওয়ার্ড' : 'Create password'}
                                  className="w-full h-11 pl-10 pr-10 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#7C3AED] focus:ring-4 focus:ring-[#7C3AED]/10 transition-all"
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowSignupPass((v) => !v)}
                                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                                  aria-label={showSignupPass ? 'Hide password' : 'Show password'}
                                >
                                  {showSignupPass ? (
                                    <EyeOff className="w-4 h-4" />
                                  ) : (
                                    <Eye className="w-4 h-4" />
                                  )}
                                </button>
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <label className="block text-xs font-medium text-slate-600">
                                {lang === 'bn' ? 'নিশ্চিত করুন' : 'Confirm Password'}
                              </label>
                              <div className="relative">
                                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type={showSignupConfirm ? 'text' : 'password'}
                                  required
                                  minLength={6}
                                  maxLength={128}
                                  autoComplete="new-password"
                                  value={signupConfirm}
                                  onChange={(e) => {
                                    setSignupConfirm(e.target.value);
                                    setErrorMsg(null);
                                  }}
                                  placeholder={lang === 'bn' ? 'পুনরায় দিন' : 'Re-enter'}
                                  className="w-full h-11 pl-10 pr-10 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#7C3AED] focus:ring-4 focus:ring-[#7C3AED]/10 transition-all"
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowSignupConfirm((v) => !v)}
                                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                                  aria-label={
                                    showSignupConfirm ? 'Hide confirm password' : 'Show confirm password'
                                  }
                                >
                                  {showSignupConfirm ? (
                                    <EyeOff className="w-4 h-4" />
                                  ) : (
                                    <Eye className="w-4 h-4" />
                                  )}
                                </button>
                              </div>
                            </div>
                          </div>

                          {errorMsg && (
                            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                              <span>{errorMsg}</span>
                            </div>
                          )}

                          {/* Action Buttons matching screenshot layout */}
                          <div className="grid grid-cols-3 gap-3 pt-1">
                            <button
                              type="button"
                              onClick={() => switchPage('login')}
                              className="col-span-1 h-11 px-3 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap flex items-center justify-center"
                            >
                              <span>{lang === 'bn' ? 'বাতিল' : 'Cancel'}</span>
                            </button>

                            <motion.button
                              whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                              whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
                              type="submit"
                              disabled={isSubmitting}
                              className="col-span-2 h-11 px-5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 text-white font-semibold text-xs sm:text-sm transition-all shadow-[0_8px_20px_-6px_rgba(124,58,237,0.55)] flex items-center justify-center gap-2 whitespace-nowrap"
                            >
                              {isSubmitting ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <UserPlus className="w-4 h-4" />
                              )}
                              <span>
                                {isSubmitting
                                  ? lang === 'bn'
                                    ? 'জমা হচ্ছে...'
                                    : 'Creating...'
                                  : lang === 'bn'
                                    ? 'সাইনআপ করুন'
                                    : 'Create Account'}
                              </span>
                            </motion.button>
                          </div>
                        </motion.form>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {/* Quiet Disclaimer Note (mirrors screenshot's bottom legal caption) */}
                <p className="text-[11px] text-slate-400 leading-relaxed pt-6">
                  {lang === 'bn'
                    ? 'অ্যাকাউন্ট তথ্য জমা দেওয়ার পর জয় এজেন্ট সিস্টেম থেকে যাচাই সম্পন্ন হলেই আপনার অ্যাডমিন ড্যাশবোর্ড অ্যাক্সেস সক্রিয় হবে।'
                    : 'By signing in or creating an account, your credentials are verified and protected under Joy Agent access governance.'}
                </p>
              </div>

              {/* RIGHT PANEL: Frosted Pearl Summary + 3D Isometric Cube Cluster */}
              <div className="lg:col-span-5 bg-[#F8FAFC] border-t lg:border-t-0 lg:border-l border-slate-200/75 flex flex-col justify-between relative overflow-hidden">
                <div className="p-6 sm:p-8 space-y-5 relative z-10">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-slate-900">
                      {lang === 'bn' ? 'অ্যাক্সেস ভেরিফিকেশন' : 'Joy Agent Portal'}
                    </h2>
                    <span className="text-xs font-medium text-slate-400 inline-flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#7C3AED]" />
                      <span>{lang === 'bn' ? 'সুরক্ষিত' : 'Verified'}</span>
                    </span>
                  </div>

                  {/* Two Selectable Workflow Cards (mirrors Starter Plan radio cards) */}
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => switchPage('login')}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center gap-3 ${
                        isLogin
                          ? 'bg-white border-[#7C3AED] shadow-xs ring-1 ring-[#7C3AED]/15'
                          : 'bg-white/75 border-slate-200/80 hover:border-slate-300'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 border ${
                          isLogin
                            ? 'border-[#7C3AED] bg-[#7C3AED]'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {isLogin && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-900">
                          {lang === 'bn' ? 'অনুমোদিত লগইন' : 'Verified Sign In'}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {lang === 'bn'
                            ? 'সরাসরি ড্যাশবোর্ড আনলক করুন'
                            : 'Instant CrewSync HQ dashboard access'}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => switchPage('signup')}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center gap-3 ${
                        !isLogin
                          ? 'bg-white border-[#7C3AED] shadow-xs ring-1 ring-[#7C3AED]/15'
                          : 'bg-white/75 border-slate-200/80 hover:border-slate-300'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 border ${
                          !isLogin
                            ? 'border-[#7C3AED] bg-[#7C3AED]'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {!isLogin && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-900">
                          {lang === 'bn' ? 'নতুন রেজিস্ট্রেশন' : 'New Admin Registration'}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {lang === 'bn'
                            ? 'জয় এজেন্ট অনুমোদনের মাধ্যমে সক্রিয় হয়'
                            : 'Activated after Joy Agent approval'}
                        </div>
                      </div>
                      <ArrowRight
                        className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                          !isLogin ? 'text-[#7C3AED] translate-x-0.5' : 'text-slate-400'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Summary Divider Row */}
                  <div className="pt-3 border-t border-slate-200/80 space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {lang === 'bn' ? 'নিরাপত্তা গেটওয়ে' : 'Gateway'}
                      </span>
                      <span className="text-sm font-extrabold text-slate-900">
                        {lang === 'bn' ? 'জয় এজেন্ট' : 'Joy Agent'}
                      </span>
                    </div>
                    <div className="flex items-start gap-2 text-[11px] text-slate-500 leading-relaxed">
                      <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span>
                        {lang === 'bn'
                          ? 'জয় এজেন্ট এনক্রিপশন ও রিয়েল-টাইম যাচাইয়ের মাধ্যমে আপনার সকল অপারেশন তথ্য নিরাপদ।'
                          : 'Guaranteed end-to-end verification and encrypted session protection via Joy Agent.'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bottom 3D Isometric Glass & Violet Cube Cluster */}
                <IsometricCubeCluster
                  authView={authView}
                  rotateX={cubeRotateX}
                  rotateY={cubeRotateY}
                />
              </div>
            </div>
          </motion.div>
        </main>

        {/* Quiet Footer */}
        <footer className="relative z-20 w-full max-w-[1020px] mx-auto px-4 sm:px-6 pb-5 text-center sm:text-left text-[11px] text-slate-500">
          CrewSync HQ · {lang === 'bn' ? 'জয় এজেন্ট স্মার্ট ফিল্ড অপারেশনস' : 'Joy Agent Smart Field Operations'}
        </footer>
      </div>
    </MotionConfig>
  );
}
