import { notFound } from 'next/navigation';
import supabase from '@/lib/supabase';
import PrintClient from './PrintClient';

export default async function PrintLabelsPage({ searchParams }: { searchParams: Promise<{ id: string; qty: string }> }) {
  const { id, qty } = await searchParams;
  
  if (!id) return notFound();

  const { data: product } = await supabase
    .from('items')
    .select('*')
    .eq('item_id', id)
    .single();

  if (!product) return notFound();

  const copies = parseInt(qty, 10) || 1;

  return <PrintClient product={product} qty={copies} />;
}
