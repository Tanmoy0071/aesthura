'use client';
import { useEffect } from 'react';
import { initRunway, type RunwayData } from '@/lib/runway';

// The runway markup is server-rendered; this mounts the motion engine on it and tears it down on unmount.
export default function RunwayEngine({ data }: { data: RunwayData }) {
  useEffect(() => initRunway(data), [data]);
  return null;
}
