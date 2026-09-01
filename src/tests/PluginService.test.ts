/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

// tslint:disable
import * as chai from 'chai';
import chaiAsPromised from 'chai-as-promised';
import { PluginService } from '../server/services/PluginService';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('Plugin Service Service', () => {

    describe('Register and load a Extension.', () => {
        before(() => {
            PluginService.getInstance().pluginManager.register('test:extension', 'MyPlugin', (data, host, options) => {
                return {
                    pluginId: "KIXStart"
                };
            });
        });

        it('Should register a plugin in the plugin manager.', async () => {

            const extensions = await PluginService.getInstance().getExtensions<any>('test:extension');

            expect(extensions).not.empty;
            expect(extensions[0].pluginId).equal("KIXStart");
        });
    });
});
