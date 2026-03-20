import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Smartphone, Camera, Zap, Trophy, ExternalLink, Copy, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ARGame from './components/ARGame';

export default function App() {
  const [isARMode, setIsARMode] = useState(false);
  const [appUrl, setAppUrl] = useState('');
  const [isIOS, setIsIOS] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // Check if we are already in AR mode via query param
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'ar') {
      setIsARMode(true);
    }
    setAppUrl(window.location.href.split('?')[0] + '?mode=ar');
    setIsIOS(/iPhone|iPad|iPod/i.test(navigator.userAgent));
  }, []);

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy: ', err);
    }
  };

  if (isARMode) {
    return <ARGame onExit={() => setIsARMode(false)} />;
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-white flex flex-col items-center justify-center p-6 font-sans">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full text-center space-y-8"
      >
        <header className="space-y-2">
          <div className="flex justify-center mb-4">
            <div className="p-4 bg-emerald-500/10 rounded-full border border-emerald-500/20">
              <Zap className="w-12 h-12 text-emerald-500" />
            </div>
          </div>
          <h1 className="text-4xl font-bold tracking-tight">AR Slot Machine</h1>
          <p className="text-neutral-400 text-lg">Experience the thrill of the casino in your own space with WebAR.</p>
        </header>

        <div className="flex flex-col items-center">
          <div className="bg-white p-8 rounded-3xl shadow-2xl shadow-emerald-500/20 inline-block mx-auto">
            {appUrl && (
              <QRCodeSVG 
                value={appUrl} 
                size={256}
                level="H"
                includeMargin={false}
                className="rounded-lg"
              />
            )}
          </div>

          <motion.button 
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => window.location.href = appUrl}
            className="mt-6 w-full max-w-[256px] py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-bold flex items-center justify-center gap-3 transition-all shadow-lg shadow-emerald-500/25"
          >
            <Smartphone className="w-5 h-5" />
            OPEN ON PHONE
          </motion.button>

          <motion.button 
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={copyToClipboard}
            className="mt-3 w-full max-w-[256px] py-3 bg-white/5 hover:bg-white/10 text-white rounded-2xl border border-white/10 font-bold flex items-center justify-center gap-3 transition-all"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-500" />
                COPIED!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-neutral-400" />
                COPY LINK
              </>
            )}
          </motion.button>

          {isIOS && (
            <div className="mt-4 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl max-w-[256px]">
              <p className="text-emerald-500 text-xs font-bold uppercase mb-1 flex items-center gap-2">
                <Zap className="w-3 h-3" />
                Safari User?
              </p>
              <p className="text-neutral-400 text-[10px] leading-tight">
                If AR doesn't start, check "Advanced &gt; Feature Flags" in Safari settings to enable WebXR.
              </p>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="flex items-center justify-center gap-3 text-emerald-400 font-medium">
            <Smartphone className="w-5 h-5" />
            <span>Scan with your mobile device</span>
          </div>

          <button 
            onClick={() => window.open('https://on.bet99.ca/en/home', '_blank')}
            className="w-full py-4 bg-white/5 hover:bg-white/10 text-white rounded-2xl border border-white/10 font-bold flex items-center justify-center gap-3 transition-all"
          >
            <ExternalLink className="w-5 h-5 text-emerald-500" />
            VISIT BET99
          </button>

          <div className="bg-white/5 p-6 rounded-2xl border border-white/10 text-sm">
            <p className="text-emerald-500 font-black uppercase mb-2">Instructions:</p>
            <p className="text-neutral-200 font-medium">
              MOVE YOUR PHONE AROUND UNTIL YOU SEE A GREEN TARGET - TAP TO PLACE THE SUPER SLOT MACHINE
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 text-left">
            <div className="flex items-start gap-4 p-4 bg-white/5 rounded-2xl border border-white/10">
              <div className="p-2 bg-emerald-500/20 rounded-lg">
                <Camera className="w-5 h-5 text-emerald-500" />
              </div>
              <div>
                <h3 className="font-semibold">Markerless AR</h3>
                <p className="text-sm text-neutral-400">No markers needed. Just tap to place the machine anywhere.</p>
              </div>
            </div>
            <div className="flex items-start gap-4 p-4 bg-white/5 rounded-2xl border border-white/10">
              <div className="p-2 bg-emerald-500/20 rounded-lg">
                <Trophy className="w-5 h-5 text-emerald-500" />
              </div>
              <div>
                <h3 className="font-semibold">Big Wins</h3>
                <p className="text-sm text-neutral-400">Over-the-top fireworks and sounds when you hit the jackpot.</p>
              </div>
            </div>
          </div>
        </div>

        <footer className="pt-8 text-neutral-500 text-sm">
          Built with Three.js & WebXR
        </footer>
      </motion.div>
    </div>
  );
}
