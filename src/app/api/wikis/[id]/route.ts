import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { extractBlocksFromDoc } from "@/lib/wiki/serialize";
import type { JSONContent } from "@tiptap/core";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Params) {
  const { id } = await ctx.params;
  const supabase = await getSupabaseServerClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: wiki, error } = await supabase
    .from("wikis")
    .select("id, title, description, doc, updated_at")
    .eq("id", id)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }

  const { data: blocksData, error: blocksError } = await supabase
    .from("blocks")
    .select("id, block_id, block_type, content, text_content, block_order")
    .eq("wiki_id", params.id)
    .order("block_order", { ascending: true });

  if (blocksError) {
    return NextResponse.json({ error: blocksError.message }, { status: 500 });
  }

  return NextResponse.json({
    wiki: {
      id: wiki.id,
      title: wiki.title,
      description: wiki.description,
      updatedAt: wiki.updated_at,
      doc: wiki.doc,
      blocks: blocksData ?? [],
    },
  });
}

export async function PUT(req: Request, ctx: Params) {
  const { id } = await ctx.params;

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

  const { error: updateError } = await supabase
    .from("wikis")
    .update({
      title,
      description,
      doc,
    })
    .eq("id", id);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  if (blocks.length > 0) {
    const insertBlocks = blocks.map((b) => ({
      wiki_id: id,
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
      return NextResponse.json({ error: blocksError.message }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true });
}

