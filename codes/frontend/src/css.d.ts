/// <reference types="react/experimental" />
import 'react'
declare module 'react' {
  interface CSSProperties {
    [name: `--${string}`]: string | number | undefined
  }
}
