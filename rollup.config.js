import terser from '@rollup/plugin-terser';
import { nodeResolve } from '@rollup/plugin-node-resolve';

export default [
    {
        input: 'scripts/json-signature-utils.js',
        output: [{
            file: 'build/json-signature-utils.js',
            format: 'es',
        }, {
            file: 'build/json-signature-utils.min.js',
            format: 'es',
            plugins: [
                terser({ mangle: { keep_classnames: true, keep_fnames: true }}),
            ],
        }],
        plugins: [nodeResolve()],
    }
];
