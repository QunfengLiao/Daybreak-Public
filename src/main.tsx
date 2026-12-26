import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import '../controls/src/tokens.css'
import '../controls/src/controls.css'
import '../controls/src/layers.css'
import './shell.css'
import App from './App'
import { floating } from './platform/mini'
import { capturing } from './platform/capture'
import QuickAdd from './features/plans/QuickAdd'
import MiniClock from './features/focus/MiniClock'

createRoot(document.getElementById('app')!).render(
  <MotionConfig reducedMotion="user">
    {floating ? <MiniClock /> : capturing ? <QuickAdd /> : <App />}
  </MotionConfig>,
)
