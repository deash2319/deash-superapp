'use client'

import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { EmptyState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'

export const SampleHomeScreen = () => (
  <main className="flex flex-1 flex-col p-4">
    <h1 className="type-title">Sample</h1>
    <div className="flex flex-1 flex-col justify-center">
      <EmptyState
        title="Nothing here yet"
        message="This app shows that each one has its own look."
      />
    </div>
    <Sheet trigger={<Button size="block">Add something</Button>} title="Add something">
      <Input aria-label="Name" placeholder="Name" />
      <Button size="block" onClick={() => toast('Sample apps do not save anything')}>
        Save
      </Button>
    </Sheet>
  </main>
)
