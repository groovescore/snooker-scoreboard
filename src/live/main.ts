// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { mount } from 'svelte';
import Viewer from './Viewer.svelte';

mount(Viewer, { target: document.getElementById('app') });
