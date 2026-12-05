import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/base.css'
import './i18n/index.ts'
import { Shell } from './Shell.tsx'

const root = document.getElementById('root')
if (root) createRoot(root).render(<StrictMode><Shell /></StrictMode>)
