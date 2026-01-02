# rag-wiki

Tiptap 기반 블록 ID 위키 편집기 + Supabase RLS/RAG 준비용 스켈레톤.

## 빠른 시작

1) 의존성
```
npm install
```

2) 환경변수 작성  
`.env.example`를 복사해 `.env.local`을 만들고 Supabase 프로젝트 값으로 채우세요.

3) Supabase 스키마 적용  
프로젝트 SQL 에디터에서 `supabase/schema.sql`을 실행하면 테이블/RLS가 생성됩니다.

4) 개발 서버
```
npm run dev
```

## 주요 포인트
- **블록 단위 ID**: `BlockIdExtension`이 모든 블록에 `blockId`를 부여해 RAG/그래프 키로 활용.
- **SSO**: Supabase OAuth(Google) 버튼 포함. 로그인 후 블록/위키 업로드 페이로드를 콘솔에서 확인.
- **RLS**: `wikis`, `blocks`, `edges`, `embeddings` 모두 `owner_id = auth.uid()` 베이스 정책.

## 다음 단계 아이디어
- Route Handler/Edge Function에서 `blocks`/`wikis`를 upsert하는 API 추가.
- Embedding 생성 배치(서비스 롤 키)와 `edges` 작성 UX.
- okchat 연동용 Webhook/REST 어댑터 모듈 분리.
