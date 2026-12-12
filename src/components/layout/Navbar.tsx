import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { LoginModal } from '../auth/LoginModal';
import {
  BookOpen,
  User as UserIcon,
  LogOut,
  ShieldAlert,
  GraduationCap,
  Sparkles,
  RotateCcw,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const { currentUser, schoolProfile, activeRole, logout, resetAllData } = useApp();
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  return (
    <>
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-40 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Left Brand */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-sky-500 p-0.5 shadow-md flex items-center justify-center">
                <div className="w-full h-full bg-slate-900 rounded-[10px] flex items-center justify-center">
                  <BookOpen className="w-5 h-5 text-indigo-400" />
                </div>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-lg tracking-wider text-white">
                    KAGUM
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 hidden sm:block">
                  Kumpulan Administrasi Guru Madrasah
                </p>
              </div>
            </div>

            {/* School Context & Active Academic Year */}
            <div className="hidden lg:flex items-center gap-3 bg-slate-800/80 px-3.5 py-1.5 rounded-lg border border-slate-700/60 text-xs">
              <GraduationCap className="w-4 h-4 text-indigo-400" />
              <div>
                <span className="font-semibold text-slate-200">
                  {schoolProfile.namaMadrasah}
                </span>
                <span className="text-slate-400 ml-2">
                  TA {schoolProfile.tahunAjaran} ({schoolProfile.semester})
                </span>
              </div>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-3">
              {currentUser ? (
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 bg-slate-800/90 hover:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700/80 text-xs transition-all">
                    {currentUser.avatarUrl ? (
                      <img
                        src={currentUser.avatarUrl}
                        alt={currentUser.name}
                        className="w-7 h-7 rounded-full object-cover border border-indigo-400"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold">
                        {currentUser.name.charAt(0)}
                      </div>
                    )}
                    <div className="text-left hidden sm:block">
                      <p className="font-semibold text-slate-100 text-xs">
                        {currentUser.name}
                      </p>
                      <p className="text-[10px] text-slate-400 flex items-center gap-1 capitalize">
                        {activeRole === 'admin' ? (
                          <span className="text-indigo-300 font-semibold flex items-center gap-1">
                            <ShieldAlert className="w-3 h-3" /> Admin
                          </span>
                        ) : (
                          <span className="text-sky-400 font-semibold flex items-center gap-1">
                            <Sparkles className="w-3 h-3" /> Guru ({currentUser.kelas})
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => setIsLoginOpen(true)}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    title="Ganti Peran / Akun"
                  >
                    Ganti Peran
                  </button>

                  <button
                    onClick={logout}
                    className="p-2 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                    title="Keluar"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setIsLoginOpen(true)}
                  className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-xl shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <UserIcon className="w-4 h-4" />
                  Masuk Akun
                </button>
              )}

              <button
                onClick={() => setShowResetConfirm(true)}
                className="p-2 text-slate-400 hover:text-amber-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                title="Reset Data Demo"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {showResetConfirm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-100 text-slate-800">
            <div className="flex items-center gap-3 text-amber-600">
              <div className="p-3 bg-amber-50 rounded-2xl">
                <RotateCcw className="w-6 h-6 text-amber-600" />
              </div>
              <div>
                <h3 className="font-bold text-slate-800 text-base">Reset Ke Setelan Awal</h3>
                <p className="text-xs text-slate-500">Mengembalikan data ke pengaturan pabrik</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 leading-relaxed">
              Apakah Anda yakin ingin mengembalikan semua data ke setelan awal pabrik?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  resetAllData();
                  setShowResetConfirm(false);
                }}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                Ya, Reset Data
              </button>
            </div>
          </div>
        </div>
      )}

      <LoginModal isOpen={isLoginOpen} onClose={() => setIsLoginOpen(false)} />
    </>
  );
};
