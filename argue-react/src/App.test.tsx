import React from 'react';
import { render, screen } from '@testing-library/react';
import App from './App';

test('renders the statement prompt', () => {
  render(<App />);
  expect(
    screen.getByText(/enter a statement you want to argue for/i)
  ).toBeInTheDocument();
});
