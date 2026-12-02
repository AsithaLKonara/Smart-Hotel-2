import UnifiedPOS from '@/components/pos/unified-pos'

export const metadata = {
  title: 'Kitchen POS | SmartHotel',
}

export default function KitchenPOSPage() {
  return (
    <div className="flex-1 bg-background dark:bg-[#090A0C] text-foreground dark:text-white">
      <div className="p-6 pb-0 border-b border-border dark:border-white/5">
        <h1 className="text-2xl font-bold text-foreground dark:text-white mb-2">Kitchen Point of Sale</h1>
        <p className="text-muted-foreground dark:text-white/60 text-sm mb-4">Process food and beverage orders directly from the kitchen.</p>
      </div>
      <UnifiedPOS role="KITCHEN" />
    </div>
  )
}
