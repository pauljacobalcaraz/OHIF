'use strict';

const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'OHIF Dental Viewer API',
      version: '1.0.0',
      description:
        'Backend API for the OHIF Dental Viewer — authentication, viewer state persistence, and dental measurement storage.',
      contact: { name: 'Dental Viewer Team' },
    },
    servers: [
      { url: 'http://localhost:3001', description: 'Local development' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Obtain a token from POST /api/auth/login, then pass it here.',
        },
      },
      schemas: {
        // ── Auth ──────────────────────────────────────────────────────────────
        RegisterBody: {
          type: 'object',
          required: ['username', 'email', 'password'],
          properties: {
            username: { type: 'string', minLength: 3, maxLength: 32, example: 'dr.smith' },
            email:    { type: 'string', format: 'email', example: 'dr.smith@clinic.com' },
            password: { type: 'string', minLength: 8, example: 'S3cur3P@ss' },
          },
        },
        LoginBody: {
          type: 'object',
          required: ['username', 'password'],
          properties: {
            username: { type: 'string', example: 'dr.smith' },
            password: { type: 'string', example: 'S3cur3P@ss' },
          },
        },
        AuthResponse: {
          type: 'object',
          properties: {
            accessToken:  { type: 'string', example: 'eyJhbGci...' },
            refreshToken: { type: 'string', example: 'eyJhbGci...' },
            user: { $ref: '#/components/schemas/User' },
          },
        },
        User: {
          type: 'object',
          properties: {
            _id:       { type: 'string', example: '664f1a2b3c4d5e6f7a8b9c0d' },
            username:  { type: 'string', example: 'dr.smith' },
            email:     { type: 'string', example: 'dr.smith@clinic.com' },
            role:      { type: 'string', enum: ['viewer', 'admin'], example: 'viewer' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        // ── Viewer State ──────────────────────────────────────────────────────
        ViewerState: {
          type: 'object',
          description: 'Arbitrary viewer UI state — all fields are optional.',
          properties: {
            theme:           { type: 'string', enum: ['default', 'dental-light'], example: 'dental-light' },
            selectedTeeth:   { type: 'array', items: { type: 'integer' }, example: [11, 21, 31] },
            toothNumbering:  { type: 'string', enum: ['FDI', 'Universal'], example: 'FDI' },
            layout:          { type: 'string', example: '2x2' },
            activeViewport:  { type: 'integer', example: 0 },
            hangingProtocol: { type: 'string', example: 'hpDental' },
            windowLevel: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  windowCenter: { type: 'number', example: 400 },
                  windowWidth:  { type: 'number', example: 1500 },
                },
              },
            },
          },
          additionalProperties: true,
        },
        // ── Measurements ──────────────────────────────────────────────────────
        MeasurementValue: {
          type: 'object',
          description: 'Tool-specific value object.',
          properties: {
            value: { type: 'number', example: 21.4 },
            unit:  { type: 'string', example: 'mm' },
          },
          additionalProperties: true,
        },
        Measurement: {
          type: 'object',
          properties: {
            _id:           { type: 'string', example: '664f1a2b3c4d5e6f7a8b9c0d' },
            annotationUID: { type: 'string', example: 'cs-ann-uuid-1234' },
            label:         { type: 'string', example: 'PA length' },
            toolName:      { type: 'string', example: 'Length' },
            value:         { $ref: '#/components/schemas/MeasurementValue' },
            studyUID:      { type: 'string', example: '1.2.840.10008.5.1.4.1.1.4' },
            createdAt:     { type: 'string', format: 'date-time' },
            updatedAt:     { type: 'string', format: 'date-time' },
          },
        },
        MeasurementInput: {
          type: 'object',
          required: ['annotationUID', 'label', 'toolName', 'value'],
          properties: {
            annotationUID: { type: 'string', example: 'cs-ann-uuid-1234' },
            label:         { type: 'string', example: 'PA length' },
            toolName:      { type: 'string', example: 'Length' },
            value:         { $ref: '#/components/schemas/MeasurementValue' },
          },
        },
        // ── Errors ────────────────────────────────────────────────────────────
        Error: {
          type: 'object',
          properties: {
            error: { type: 'string', example: 'Invalid credentials' },
          },
        },
        ValidationError: {
          type: 'object',
          properties: {
            errors: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  msg:   { type: 'string' },
                  path:  { type: 'string' },
                  value: { type: 'string' },
                },
              },
            },
          },
        },
      },
    },
    // Default security requirement for protected routes
    security: [{ bearerAuth: [] }],
  },
  // Scan all route files for JSDoc annotations
  apis: ['./src/routes/*.js'],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
