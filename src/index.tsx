import React from 'react';
import { defineExtension } from '@grove/sdk';
import { OpenClaudeWindowView } from './OpenClaudeWindowView';

export default defineExtension({
  id: 'openclaude',
  DashboardView: () => <OpenClaudeWindowView />,
  windows: {
    openclaude: () => <OpenClaudeWindowView />,
  },
});
