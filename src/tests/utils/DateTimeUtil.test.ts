/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

/* tslint:disable */

import * as chai from 'chai';
import chaiAsPromised from 'chai-as-promised';
import { DateTimeUtil } from '../../frontend-applications/agent-portal/modules/base-components/webapp/core/DateTimeUtil';
import { KIXModulesService } from '../../frontend-applications/agent-portal/modules/base-components/webapp/core/KIXModulesService';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('DateTimeUtil', () => {

    describe('getLocalDateString', () => {

        it('Should give the data in english format', async () => {
            const localeDate = await DateTimeUtil.getLocalDateString('2020-01-02 10:00', 'en-GB');
            expect(localeDate).equals('02/01/2020');
        });

        it('Should give the data in english (US) format', async () => {
            const localeDate = await DateTimeUtil.getLocalDateString('2020-01-02 10:00', 'en-US');
            expect(localeDate).equals('01/02/2020');
        });

        it('Should give the data in german format', async () => {
            const localeDate = await DateTimeUtil.getLocalDateString('2020-01-02 10:00', 'de-DE');
            expect(localeDate).equals('02.01.2020');
        });

    });

    describe('getLocalDateTimeString', () => {

        let orgFunction;
        before(() => {
            orgFunction = KIXModulesService.getInstance().getBackenTimezoneOffset;
            KIXModulesService.getInstance().getBackenTimezoneOffset = (): number => {
                return 5 * 60;
            }
        });

        it('Should give the data in english format', async () => {
            const localeDate = await DateTimeUtil.getLocalDateTimeString('2026-07-03 10:30:45', 'en-GB');
            expect(localeDate).equals('03/07/2026, 10:30');
        });

        it('Should give the data in english format with seconds', async () => {
            const localeDate = await DateTimeUtil.getLocalDateTimeString('2026-07-03 10:30:45', 'en-GB', false, true);
            expect(localeDate).equals('03/07/2026, 10:30:45');
        });

        it('Should give the data in english (US) format', async () => {
            const localeDate = await DateTimeUtil.getLocalDateTimeString('2026-07-03 10:30:45', 'en-US');
            expect(localeDate).equals('07/03/2026, 10:30 AM');
        });

        it('Should give the data in german format', async () => {
            const localeDate = await DateTimeUtil.getLocalDateTimeString('2026-07-03 10:30:45', 'de-DE');
            expect(localeDate).equals('03.07.2026, 10:30');
        });

        it('Should give the data in german format with seconds', async () => {
            const localeDate = await DateTimeUtil.getLocalDateTimeString('2026-07-03 10:30:45', 'de-DE', false, true);
            expect(localeDate).equals('03.07.2026, 10:30:45');
        });

        it('Should give the data in english format with date value', async () => {
            const localeDate = await DateTimeUtil.getLocalDateTimeString(new Date('2026-07-03 10:30:45'), 'en-GB');
            expect(localeDate).equals('03/07/2026, 10:30');
        });

        it('Should give the data in english format with offset', async () => {
            const localeDate = await DateTimeUtil.getLocalDateTimeString('2026-07-03 10:30:45', 'en-GB', true, true);
            expect(localeDate).equals('03/07/2026, 10:35:45');
        });

        after(() => {
            KIXModulesService.getInstance().getBackenTimezoneOffset = orgFunction;
        });

    });

    describe('betweenDays - check if the current day between the given date range', () => {

        it('Check betweenDays / d1: -1w / d2: current day / withTime: NO / withSeconds: NO / should be true', async () => {
            const d1 = new Date();
            const d2 = new Date();

            d1.setDate(d1.getDate() - 7);

            const result = DateTimeUtil.betweenDays(d1, d2);
            expect(result).true;
        });

        it('Check betweenDays / d1: -1w / d2: -1d / withTime: NO / withSeconds: NO / should be false', async () => {
            const d1 = new Date();
            const d2 = new Date();

            d1.setDate(d1.getDate() - 7);
            d2.setDate(d2.getDate() - 1);

            const result = DateTimeUtil.betweenDays(d1, d2);
            expect(result).false;
        });

        it('Check betweenDays / d1: -1d / d2: +2d / withTime: YES / withSeconds: NO / should be true', async () => {
            const d1 = new Date();
            const d2 = new Date();

            d1.setDate(d1.getDate() - 1);
            d2.setDate(d2.getDate() + 2);

            const result = DateTimeUtil.betweenDays(d1, d2);
            expect(result, `${d1} - ${d2}`).true;
        });

        it('Check betweenDays / d1: -1d / d2: +1d / withTime: YES / withSeconds: YES / should be true', async () => {
            const d1 = new Date();
            const d2 = new Date();

            d1.setDate(d1.getDate() - 1);
            d2.setDate(d2.getDate() + 1);

            const result = DateTimeUtil.betweenDays(d1, d2);
            expect(result).true;
        });
    });

    describe('calculateTimeIntervalWithSeconds', () => {

        it('Check zero', async () => {
            const timeString = DateTimeUtil.calculateTimeIntervalWithSeconds(0);
            expect(timeString).equals('00h 00m 00s');
        });

        it('Check positive / only seconds', async () => {
            const timeString = DateTimeUtil.calculateTimeIntervalWithSeconds(23);
            expect(timeString).equals('00h 00m 23s');
        });

        it('Check positive / only minutes', async () => {
            const timeString = DateTimeUtil.calculateTimeIntervalWithSeconds(23 * 60);
            expect(timeString).equals('00h 23m 00s');
        });

        it('Check positive / only hours', async () => {
            const timeString = DateTimeUtil.calculateTimeIntervalWithSeconds(23 * 60 * 60);
            expect(timeString).equals('23h 00m 00s');
        });

        it('Check positive / mixed', async () => {
            const timeString = DateTimeUtil.calculateTimeIntervalWithSeconds(23 * 60 * 60 + 23 * 60 + 23);
            expect(timeString).equals('23h 23m 23s');
        });

        it('Check positive / mixed with three digets', async () => {
            const timeString = DateTimeUtil.calculateTimeIntervalWithSeconds(654 * 60 * 60 + 32 * 60 + 10);
            expect(timeString).equals('654h 32m 10s');
        });

        it('Check negative / only seconds', async () => {
            const timeString = DateTimeUtil.calculateTimeIntervalWithSeconds(-23);
            expect(timeString).equals('-00h 00m 23s');
        });

        it('Check negative / only minutes', async () => {
            const timeString = DateTimeUtil.calculateTimeIntervalWithSeconds(-23 * 60);
            expect(timeString).equals('-00h 23m 00s');
        });

        it('Check negative / only hours', async () => {
            const timeString = DateTimeUtil.calculateTimeIntervalWithSeconds(-23 * 60 * 60);
            expect(timeString).equals('-23h 00m 00s');
        });

        it('Check negative / mixed', async () => {
            const timeString = DateTimeUtil.calculateTimeIntervalWithSeconds(-(23 * 60 * 60 + 23 * 60 + 23));
            expect(timeString).equals('-23h 23m 23s');
        });

        it('Check negative / mixed with three digets', async () => {
            const timeString = DateTimeUtil.calculateTimeIntervalWithSeconds(-(654 * 60 * 60 + 32 * 60 + 10));
            expect(timeString).equals('-654h 32m 10s');
        });
    });

    describe('calculateDate', () => {
        const date = new Date('2026-07-03 12:00:00');

        it('Check if now is used without orgDate parameter', async () => {
            const timeString = DateTimeUtil.calculateDate(0, 's');
            expect(timeString).equals(DateTimeUtil.getKIXDateTimeString(new Date()));
        });

        it('Check seconds', async () => {
            const timeString = DateTimeUtil.calculateDate(360, 's', date);
            expect(timeString).equals('2026-07-03 12:06:00');
        });

        it('Check minutes', async () => {
            const timeString = DateTimeUtil.calculateDate(10, 'm', date);
            expect(timeString).equals('2026-07-03 12:10:00');
        });

        it('Check hours', async () => {
            const timeString = DateTimeUtil.calculateDate(10, 'h', date);
            expect(timeString).equals('2026-07-03 22:00:00');
            const timeString2 = DateTimeUtil.calculateDate(20, 'h', date);
            expect(timeString2).equals('2026-07-04 08:00:00');
        });

        it('Check days', async () => {
            const timeString = DateTimeUtil.calculateDate(2, 'd', date);
            expect(timeString).equals('2026-07-05 12:00:00');
        });

        it('Check weeks', async () => {
            const timeString = DateTimeUtil.calculateDate(2, 'w', date);
            expect(timeString).equals('2026-07-17 12:00:00');
        });

        it('Check months', async () => {
            const timeString = DateTimeUtil.calculateDate(2, 'M', date);
            expect(timeString).equals('2026-09-03 12:00:00');
        });

        it('Check years', async () => {
            const timeString = DateTimeUtil.calculateDate(2, 'Y', date);
            expect(timeString).equals('2028-07-03 12:00:00');
        });
    });

    describe('calculateRelativeDate', () => {

        it('Check if string vaule is used correctly (minutes)', async () => {
            const expectedTimeString = DateTimeUtil.calculateDate(10, 'm');
            const timeString = DateTimeUtil.calculateRelativeDate('10m');
            expect(timeString).equals(expectedTimeString);
        });

        it('Check if string vaule is used correctly (years)', async () => {
            const expectedTimeString = DateTimeUtil.calculateDate(10, 'Y');
            const timeString = DateTimeUtil.calculateRelativeDate('10Y');
            expect(timeString).equals(expectedTimeString);
        });
    });

});