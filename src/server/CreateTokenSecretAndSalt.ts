/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { randomBytes } from 'node:crypto';

const secret = Buffer.from(randomBytes(32)).toString('hex');
let salt = Buffer.from(randomBytes(16)).toString('hex');

if (salt.length > 16) {
    salt = salt.substring(0, 16);
}

console.log(`TOKEN_SECRET="${secret}"`);
console.log(`TOKEN_SALT="${salt}"`);