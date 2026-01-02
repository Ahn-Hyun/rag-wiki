import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { extractBlocksFromDoc } from "@/lib/wiki/serialize";
import type { JSONContent } from "@tiptap/core";

export async function GET() {
  const supabase = await getSupabaseServerClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("wikis")
    .select("id, title, description, updated_at, blocks(count)")
    .order("updated_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const items = (data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    updatedAt: row.updated_at,
    blocksCount: row.blocks?.[0]?.count ?? 0,
  }));

  return NextResponse.json({ wikis: items });
}

export async function POST(req: Request) {
  const supabase = await getSupabaseServerClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const title: string = body.title;
  const description: string = body.description ?? "";
  const doc: JSONContent = body.doc;

  if (!title || !doc) {
    return NextResponse.json({ error: "title과 doc이 필요합니다." }, { status: 400 });
  }

  const blocks = extractBlocksFromDoc(doc);

  const { data: wiki, error: wikiError } = await supabase
    .from("wikis")
    .insert({
      owner_id: session.user.id,
      title,
      description,
      doc,
    })
    .select()
    .single();

  if (wikiError || !wiki) {
    return NextResponse.json(
      { error: wikiError?.message ?? "위키 생성 실패" },
      { status: 500 }
    );
  }

  if (blocks.length > 0) {
    const insertBlocks = blocks.map((b) => ({
      wiki_id: wiki.id,
      block_id: b.block_id,
      block_type: b.block_type,
      content: b.content,
      text_content: b.text_content,
      block_order: b.block_order,
    }));

    const { error: blocksError } = await supabase
      .from("blocks")
      .upsert(insertBlocks, { onConflict: "wiki_id,block_id" });

    if (blocksError) {
      return NextResponse.json(
        { error: blocksError.message },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({ id: wiki.id });
}

