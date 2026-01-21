"use client";

import { useEffect, useMemo, useState } from "react";
import type { JSONContent } from "@tiptap/core";

import { extractBlocksFromDoc } from "@/lib/wiki/serialize";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";
import { NotionLikeEditor } from "@/components/notion-like-editor";

type WikiItem = {
  id: string;
  title: string;
  description: string;
  updatedAt: string;
  blocksCount: number;
  doc: JSONContent;
};

const initialDoc: JSONContent = {
  type: "doc",
  content: [
    {
      type: "heading",
      attrs: { level: 2 },
      content: [{ type: "text", text: "새 위키" }],
    },
    {
      type: "paragraph",
      content: [
        {
          type: "text",
          text: "여기에 내용을 작성하세요.",
        },
      ],
    },
  ],
};

const makeId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2);
};

export default function Home() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [wikis, setWikis] = useState<WikiItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [gridSize, setGridSize] = useState<number>(3);
  const [mode, setMode] = useState<"view" | "edit">("view");
  const [notice, setNotice] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [draftDoc, setDraftDoc] = useState<JSONContent>(initialDoc);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createTitle, setCreateTitle] = useState("");
  const [createDesc, setCreateDesc] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);

  // Auth 세션 확인
  useEffect(() => {
    const init = async () => {
      const { data } = await supabase.auth.getSession();
      setUser(data.session?.user ?? null);
      setAuthLoading(false);
    };
    init();

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (!session) {
        setWikis([]);
        setSelectedId(null);
      }
    });
    return () => {
      data?.subscription.unsubscribe();
    };
  }, [supabase]);

  // 로그인된 경우에만 위키 목록을 불러옴
  useEffect(() => {
    if (!user) return;
    const fetchWikis = async () => {
      try {
        const res = await fetch("/api/wikis", { cache: "no-store" });
        if (!res.ok) {
          throw new Error(await res.text());
        }
        const json = await res.json();
        if (Array.isArray(json.wikis)) {
          setWikis(json.wikis);
          setNotice(null);
        }
      } catch (err) {
        console.warn("위키 목록 불러오기 실패", err);
        setNotice("Supabase 연결에 실패했습니다.");
      }
    };
    fetchWikis();
  }, [user]);

  const selectedWiki = useMemo(
    () => wikis.find((w) => w.id === selectedId) ?? null,
    [wikis, selectedId],
  );

  useEffect(() => {
    if (selectedWiki) {
      setDraftDoc(selectedWiki.doc);
    } else {
      setDraftDoc(initialDoc);
    }
  }, [selectedWiki]);

  const gridTemplate = useMemo(
    () => ({ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }),
    [gridSize],
  );

  const handleCreateWiki = () => {
    if (!user) {
      setNotice("로그인 후 생성할 수 있습니다.");
      return;
    }
    setCreateTitle("");
    setCreateDesc("");
    setCreateError(null);
    setShowCreateModal(true);
  };

  const submitCreateWiki = async () => {
    if (!createTitle.trim()) {
      setCreateError("제목을 입력하세요.");
      return;
    }
    const newWiki: WikiItem = {
      id: makeId(),
      title: createTitle.trim(),
      description: createDesc.trim(),
      updatedAt: new Date().toISOString().slice(0, 10),
      blocksCount: 1,
      doc: initialDoc,
    };

    try {
      const res = await fetch("/api/wikis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newWiki.title,
          description: newWiki.description,
          doc: newWiki.doc,
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text);
      }
      const json = await res.json();
      const id = json.id ?? newWiki.id;
      setWikis((prev) => [...prev, { ...newWiki, id }]);
      setSelectedId(id);
      setMode("edit");
      setNotice("Supabase에 새 위키가 생성되었습니다.");
    } catch (err) {
      console.warn("Supabase 생성 실패, 로컬로만 생성", err);
      setWikis((prev) => [...prev, newWiki]);
      setSelectedId(newWiki.id);
      setMode("edit");
      setNotice("Supabase 생성 실패: 로컬 상태에만 추가되었습니다.");
    } finally {
      setShowCreateModal(false);
    }
  };

  const handleSave = async () => {
    if (!selectedWiki) return;
    const updatedDoc = draftDoc;
    const updatedBlocksCount = extractBlocksFromDoc(updatedDoc).length || (updatedDoc.content ?? []).length;

    // API 연동 시도
    try {
      const res = await fetch(`/api/wikis/${selectedWiki.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: selectedWiki.title,
          description: selectedWiki.description,
          doc: updatedDoc,
        }),
      });

      if (res.status === 401) {
        setNotice("로그인이 없어 로컬 상태만 저장합니다.");
      } else if (!res.ok) {
        const text = await res.text();
        throw new Error(text);
      } else {
        setNotice("Supabase에 저장되었습니다.");
      }
    } catch (err) {
      console.warn("Supabase 저장 실패, 로컬 상태 유지", err);
      setNotice("Supabase 저장 실패, 로컬 상태에만 반영합니다.");
    }

    // 로컬 상태 업데이트 (fallback)
    setWikis((prev) =>
      prev.map((w) =>
        w.id === selectedWiki.id
          ? {
              ...w,
              doc: updatedDoc,
              blocksCount: updatedBlocksCount,
              updatedAt: new Date().toISOString().slice(0, 10),
            }
          : w,
      ),
    );
    setMode("view");
  };

  if (!selectedWiki) {
    if (authLoading) {
      return (
        <div className="min-h-screen bg-slate-950 text-slate-50 flex items-center justify-center">
          <p className="text-slate-200">세션 확인 중...</p>
        </div>
      );
    }

    if (!user) {
      return (
        <div className="min-h-screen bg-slate-950 text-slate-50">
          <div className="mx-auto flex max-w-lg flex-col gap-4 px-6 py-16 text-center">
            <p className="text-sm font-semibold text-emerald-300">Secure Wiki</p>
            <h1 className="text-3xl font-bold">로그인이 필요합니다</h1>
            <p className="text-sm text-slate-300">
              위키 문서는 개인 영역으로 보호됩니다. SSO로 로그인한 뒤 접근하세요.
            </p>
            <div className="mt-2 flex flex-col gap-3">
              <button
                onClick={() =>
                  supabase.auth.signInWithOAuth({
                    provider: "google",
                    options: { redirectTo: process.env.NEXT_PUBLIC_APP_URL },
                  })
                }
                className="rounded-md bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow hover:bg-slate-100"
              >
                Google로 계속하기
              </button>
              <div className="rounded-lg border border-white/10 bg-white/5 px-4 py-4 text-left">
                <div className="mb-2 flex items-center justify-between text-xs text-slate-300">
                  <span>Email / Password</span>
                  <button
                    onClick={() => setAuthMode((m) => (m === "login" ? "signup" : "login"))}
                    className="text-emerald-200 hover:text-emerald-100"
                  >
                    {authMode === "login" ? "회원가입으로 전환" : "로그인으로 전환"}
                  </button>
                </div>
                <div className="flex flex-col gap-2">
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="you@example.com"
                    className="rounded-md border border-white/20 bg-slate-900 px-3 py-2 text-sm text-white"
                  />
                  <input
                    type="password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="비밀번호"
                    className="rounded-md border border-white/20 bg-slate-900 px-3 py-2 text-sm text-white"
                  />
                  <button
                    onClick={async () => {
                      setNotice(null);
                      if (!emailInput || !passwordInput) {
                        setNotice("이메일과 비밀번호를 입력하세요.");
                        return;
                      }
                      try {
                        if (authMode === "signup") {
                          const { error } = await supabase.auth.signUp({
                            email: emailInput,
                            password: passwordInput,
                            options: { emailRedirectTo: process.env.NEXT_PUBLIC_APP_URL },
                          });
                          if (error) throw error;
                          setNotice("가입 완료. 이메일 인증 후 로그인하세요.");
                        } else {
                          const { error } = await supabase.auth.signInWithPassword({
                            email: emailInput,
                            password: passwordInput,
                          });
                          if (error) throw error;
                          setNotice(null);
                        }
                      } catch (err) {
                        const message = err instanceof Error ? err.message : "로그인 오류";
                        setNotice(message);
                      }
                    }}
                    className="rounded-md bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-900 shadow hover:bg-emerald-400"
                  >
                    {authMode === "login" ? "이메일로 로그인" : "이메일로 가입"}
                  </button>
                </div>
              </div>
            </div>
            {notice && <p className="text-sm text-amber-200">{notice}</p>}
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-slate-950 text-slate-50">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10">
          <header className="flex flex-col gap-2 border-b border-white/10 pb-6">
            <p className="text-sm font-semibold text-emerald-300">Wiki Dashboard</p>
            <h1 className="text-3xl font-bold">내 위키 문서</h1>
            {notice && <p className="text-sm text-amber-200">{notice}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm text-slate-200">
                그리드 크기
                <select
                  value={gridSize}
                  onChange={(e) => setGridSize(Number(e.target.value))}
                  className="rounded-md border border-white/20 bg-slate-900 px-2 py-1 text-sm"
                >
                  {[2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n} x {n}
                    </option>
                  ))}
                </select>
              </label>
              <button
                onClick={handleCreateWiki}
                className="rounded-md bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-900 shadow hover:bg-emerald-400"
              >
                Add wiki
              </button>
            </div>
          </header>

          <section
            className="grid gap-4"
            style={gridTemplate}
            aria-label="위키 목록 그리드"
          >
            {wikis.map((wiki) => (
              <button
                key={wiki.id}
                onClick={() => setSelectedId(wiki.id)}
                className="group flex h-full flex-col rounded-xl border border-white/10 bg-white/5 p-4 text-left shadow hover:border-emerald-300/60 hover:bg-emerald-500/5 transition"
              >
                <div className="flex items-start justify-between">
                  <h2 className="text-lg font-semibold text-white group-hover:text-emerald-200">
                    {wiki.title}
                  </h2>
                  <span className="text-xs text-slate-400">{wiki.updatedAt}</span>
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-slate-200">{wiki.description}</p>
                <div className="mt-4 flex items-center gap-2 text-xs text-emerald-200">
                  <span className="rounded-full bg-emerald-500/15 px-2 py-1">
                    {wiki.blocksCount} blocks
                  </span>
                  <span className="rounded-full bg-white/10 px-2 py-1 text-slate-200">
                    private
                  </span>
                </div>
              </button>
            ))}
          </section>

          {showCreateModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
              <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 text-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                  <div>
                    <p className="text-sm text-emerald-300">새 위키 생성</p>
                    <h2 className="text-xl font-semibold">Add Wiki</h2>
                  </div>
                  <button
                    onClick={() => setShowCreateModal(false)}
                    className="rounded-md px-2 py-1 text-sm text-slate-300 hover:bg-white/10"
                    aria-label="Close modal"
                  >
                    ✕
                  </button>
                </div>
                <form
                  className="flex flex-col gap-4 px-5 py-5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submitCreateWiki();
                  }}
                >
                  <label className="flex flex-col gap-2 text-sm">
                    <span className="text-slate-200">제목</span>
                    <input
                      autoFocus
                      value={createTitle}
                      onChange={(e) => setCreateTitle(e.target.value)}
                      className="rounded-md border border-white/20 bg-slate-800 px-3 py-2 text-white focus:border-emerald-400 focus:outline-none"
                      placeholder="예: 제품 개요"
                    />
                  </label>
                  <label className="flex flex-col gap-2 text-sm">
                    <span className="text-slate-200">설명</span>
                    <textarea
                      value={createDesc}
                      onChange={(e) => setCreateDesc(e.target.value)}
                      className="min-h-[96px] rounded-md border border-white/20 bg-slate-800 px-3 py-2 text-white focus:border-emerald-400 focus:outline-none"
                      placeholder="간단한 설명을 적어주세요"
                    />
                  </label>
                  {createError && (
                    <p className="text-sm text-amber-300" role="alert">
                      {createError}
                    </p>
                  )}
                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setShowCreateModal(false)}
                      className="rounded-md border border-white/20 px-4 py-2 text-sm text-slate-200 hover:bg-white/10"
                    >
                      취소
                    </button>
                    <button
                      type="submit"
                      className="rounded-md bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-900 shadow hover:bg-emerald-400"
                    >
                      생성
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-6 py-10">
        <header className="flex flex-col gap-3 border-b border-white/10 pb-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSelectedId(null)}
                className="rounded-md border border-white/20 px-3 py-1 text-sm hover:bg-white/10"
              >
                ← 대시보드
              </button>
              <p className="text-sm font-semibold text-emerald-300">Wiki Viewer</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setMode((prev) => (prev === "view" ? "edit" : "view"))}
                className="rounded-md bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-100 shadow hover:bg-slate-700"
              >
                {mode === "view" ? "Edit" : "View"}
              </button>
              {mode === "edit" && (
                <button
                  onClick={handleSave}
                  className="rounded-md bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-900 shadow hover:bg-emerald-400"
                >
                  Save
                </button>
              )}
            </div>
          </div>
          <div>
            <h1 className="text-3xl font-bold text-white">{selectedWiki.title}</h1>
            <p className="mt-1 text-sm text-slate-300">{selectedWiki.description}</p>
            <p className="text-xs text-slate-400">업데이트: {selectedWiki.updatedAt}</p>
          </div>
        </header>

        <section className="rounded-xl border border-white/10 bg-white/5 shadow-lg">
          <div className="border-b border-white/10 px-4 py-3 text-sm uppercase tracking-wide text-slate-300">
            {mode === "view" ? "뷰어" : "편집 모드"}
          </div>
          <NotionLikeEditor
            content={draftDoc}
            editable={mode === "edit"}
            onUpdate={setDraftDoc}
          />
        </section>
      </div>
    </div>
  );
}
