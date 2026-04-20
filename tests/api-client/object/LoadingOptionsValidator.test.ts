/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import * as chai from 'chai';
import chaiAsPromised from 'chai-as-promised';
import { KIXObjectLoadingOptions } from '../../../src/frontend-applications/agent-portal/model/KIXObjectLoadingOptions';
import { FilterCriteria } from '../../../src/frontend-applications/agent-portal/model/FilterCriteria';
import { SearchOperator } from '../../../src/frontend-applications/agent-portal/modules/search/model/SearchOperator';
import { FilterDataType } from '../../../src/frontend-applications/agent-portal/model/FilterDataType';
import { FilterType } from '../../../src/frontend-applications/agent-portal/model/FilterType';
import { LoadingOptionsValidator } from '../../../src/frontend-applications/agent-portal/api-client/object/LoadingOptionsValidator';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('LoadingOptionsValidator', () => {

    describe('Numeric check', () => {

        describe('Check invalid number search with empty string value and IN operator', () => {

            const loadingOptions = new KIXObjectLoadingOptions();
            loadingOptions.filter = [
                new FilterCriteria('TEST', SearchOperator.IN, FilterDataType.NUMERIC, FilterType.AND, [''])
            ];

            const result = LoadingOptionsValidator.validateLoadingOptions(loadingOptions);

            it('Validation should retrieve error.', () => {
                expect(result?.length).equals(1);
            });

        });

        describe('Check invalid number search with empty string value and EQ operator', () => {

            const loadingOptions = new KIXObjectLoadingOptions();
            loadingOptions.filter = [
                new FilterCriteria('TEST', SearchOperator.EQ, FilterDataType.NUMERIC, FilterType.AND, '')
            ];

            const result = LoadingOptionsValidator.validateLoadingOptions(loadingOptions);

            it('Validation should retrieve error.', () => {
                expect(result?.length).equals(1);
            });

        });

        describe('Check invalid number search with string value and EQ operator', () => {

            const loadingOptions = new KIXObjectLoadingOptions();
            loadingOptions.filter = [
                new FilterCriteria('TEST', SearchOperator.EQ, FilterDataType.NUMERIC, FilterType.AND, 'VALUE')
            ];

            const result = LoadingOptionsValidator.validateLoadingOptions(loadingOptions);

            it('Validation should retrieve error.', () => {
                expect(result?.length).equals(1);
            });

        });

        describe('Check invalid number search with numeric string value and EQ operator', () => {

            const loadingOptions = new KIXObjectLoadingOptions();
            loadingOptions.filter = [
                new FilterCriteria('TEST', SearchOperator.EQ, FilterDataType.NUMERIC, FilterType.AND, '123')
            ];

            const result = LoadingOptionsValidator.validateLoadingOptions(loadingOptions);

            it('Validation should not retrieve error.', () => {
                expect(result?.length).equals(0);
            });

        });

        describe('Check invalid number search with numeric value and EQ operator', () => {

            const loadingOptions = new KIXObjectLoadingOptions();
            loadingOptions.filter = [
                new FilterCriteria('TEST', SearchOperator.EQ, FilterDataType.NUMERIC, FilterType.AND, 123)
            ];

            const result = LoadingOptionsValidator.validateLoadingOptions(loadingOptions);

            it('Validation should not retrieve error.', () => {
                expect(result?.length).equals(0);
            });

        });

        describe('Check invalid number search with numeric value and EQ operator', () => {

            const loadingOptions = new KIXObjectLoadingOptions();
            loadingOptions.filter = [
                new FilterCriteria('TEST', SearchOperator.EQ, FilterDataType.NUMERIC, FilterType.AND, [123])
            ];

            const result = LoadingOptionsValidator.validateLoadingOptions(loadingOptions);

            it('Validation should not retrieve error.', () => {
                expect(result?.length).equals(0);
            });

        });

        describe('Check invalid number search with numeric and string value and EQ operator', () => {

            const loadingOptions = new KIXObjectLoadingOptions();
            loadingOptions.filter = [
                new FilterCriteria('TEST', SearchOperator.EQ, FilterDataType.NUMERIC, FilterType.AND, [123, 'test'])
            ];

            const result = LoadingOptionsValidator.validateLoadingOptions(loadingOptions);

            it('Validation should retrieve error.', () => {
                expect(result?.length).equals(1);
            });

        });

        describe('Check invalid number search with empty array and IN operator', () => {

            const loadingOptions = new KIXObjectLoadingOptions();
            loadingOptions.filter = [
                new FilterCriteria('TEST', SearchOperator.IN, FilterDataType.NUMERIC, FilterType.AND, [])
            ];

            const result = LoadingOptionsValidator.validateLoadingOptions(loadingOptions);

            it('Validation should retrieve error.', () => {
                expect(result?.length).equals(1);
            });

        });

        describe('Check invalid number search with array value CURRENT_USER and IN operator', () => {

            const loadingOptions = new KIXObjectLoadingOptions();
            loadingOptions.filter = [
                new FilterCriteria('TEST', SearchOperator.IN, FilterDataType.NUMERIC, FilterType.AND, ['CURRENT_USER'])
            ];

            const result = LoadingOptionsValidator.validateLoadingOptions(loadingOptions);

            it('Validation should not retrieve error.', () => {
                expect(result?.length).equals(0);
            });

        });

    });

    describe('IN search check', () => {

        describe('Check for empty IN search', () => {

            const loadingOptions = new KIXObjectLoadingOptions();
            loadingOptions.filter = [
                new FilterCriteria('TEST', SearchOperator.IN, FilterDataType.NUMERIC, FilterType.AND, [])
            ];

            const result = LoadingOptionsValidator.validateLoadingOptions(loadingOptions);

            it('Validation should retrieve error.', () => {
                expect(result?.length).equals(1);
            });

        });

        describe('Check IN search with values', () => {

            const loadingOptions = new KIXObjectLoadingOptions();
            loadingOptions.filter = [
                new FilterCriteria('TEST', SearchOperator.IN, FilterDataType.NUMERIC, FilterType.AND, [1, 2, 4])
            ];

            const result = LoadingOptionsValidator.validateLoadingOptions(loadingOptions);

            it('Validation should not retrieve error.', () => {
                expect(result?.length).equals(0);
            });

        });

        describe('Check IN search with null value', () => {

            const loadingOptions = new KIXObjectLoadingOptions();
            loadingOptions.filter = [
                new FilterCriteria('TEST', SearchOperator.IN, FilterDataType.NUMERIC, FilterType.AND, null)
            ];

            const result = LoadingOptionsValidator.validateLoadingOptions(loadingOptions);

            it('Validation should retrieve error.', () => {
                expect(result?.length).equals(1);
            });

        });

        describe('Check IN search with string value', () => {

            const loadingOptions = new KIXObjectLoadingOptions();
            loadingOptions.filter = [
                new FilterCriteria('TEST', SearchOperator.IN, FilterDataType.NUMERIC, FilterType.AND, '123')
            ];

            const result = LoadingOptionsValidator.validateLoadingOptions(loadingOptions);

            it('Validation should retrieve error.', () => {
                expect(result?.length).equals(1);
            });

        });

    });

});