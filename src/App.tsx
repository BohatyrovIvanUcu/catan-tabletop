import React from 'react';
import { TabletopCanvas } from './scene/TabletopCanvas';

export function App(): React.JSX.Element {
  return (
    <main className="relative h-screen w-screen overflow-hidden bg-stone-950 text-stone-100">
      <h1 className="sr-only">Catan Tabletop</h1>
      <TabletopCanvas />
    </main>
  );
}

export default App;
