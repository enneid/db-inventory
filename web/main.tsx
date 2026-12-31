
import "reflect-metadata";
import React from 'react'
import ReactDOM from 'react-dom/client'
import {App} from './App'
import 'app-stylesheets/index.scss'
import { container } from "tsyringe";
import { Registry } from "./registry";
import { I18nProvider } from "@lingui/react";
import { i18n } from "./i18n";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./query-client";
import { ChakraProvider } from '@chakra-ui/react'
import { system } from './theme'

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
 
  <React.StrictMode>
    <I18nProvider i18n={i18n}>
      <ChakraProvider value={system}>
        <Registry.Provider value={container}> 
          <QueryClientProvider client={queryClient}>
            <App />
          </QueryClientProvider>
        </Registry.Provider>
      </ChakraProvider>
    </I18nProvider>
  </React.StrictMode>

)
