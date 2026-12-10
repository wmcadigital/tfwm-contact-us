import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { FormDataContext } from '../../../globalState/ContactUsContext';
import Form from './Form';

jest.mock('../../ContactUs/newData.json', () => ({
  pages: [
    {
      currentStepId: 'test-form',
      formComponents: [
        {
          title: 'Location',
          name: 'location',
          components: [
            {
              type: 'Address',
              required: true,
              id: 'address',
              name: 'address',
              allowMapView: true,
              inputs: [
                { name: 'area-or-town', required: true },
                { name: 'street', required: true },
              ],
            },
          ],
        },
      ],
    },
  ],
}));

jest.mock('../../../components/shared/Address/Address', () => {
  const ReactModule = jest.requireActual('react');

  return {
    __esModule: true,
    default: function MockAddress({
      register,
      errors,
      name,
      allowMapView,
      mapViewMode,
      onMapViewModeChange,
    }) {
      const [mapView, setMapView] = ReactModule.useState(mapViewMode || false);
      const makeInput = (inputName) =>
        ReactModule.createElement('input', {
          'aria-label': inputName,
          key: inputName,
          name: inputName,
          ref: register,
        });

      return ReactModule.createElement(
        ReactModule.Fragment,
        null,
        allowMapView &&
          ReactModule.createElement(
            'button',
            {
              type: 'button',
              onClick: () => {
                const nextMapView = !mapView;
                setMapView(nextMapView);
                onMapViewModeChange(nextMapView);
              },
            },
            mapView ? 'List view' : 'Map view'
          ),
        mapView
          ? [makeInput('address'), makeInput('mapPoint')]
          : [makeInput('area-or-town'), makeInput('street')],
        errors.includes(name) &&
          ReactModule.createElement('span', null, 'Enter an address or add a point on the map.')
      );
    },
  };
});

const renderForm = (mapViewModes = {}) => {
  const dispatch = jest.fn();
  render(
    <FormDataContext.Provider
      value={[
        {
          stepNum: 0,
          formData: {},
          formId: 'test-form',
          pageType: '',
          page: 'SUBMIT',
          formComponents: [],
          mapViewModes,
        },
        dispatch,
      ]}
    >
      <Form />
    </FormDataContext.Provider>
  );
  return dispatch;
};

test('does not continue when neither an address nor map point is provided', () => {
  const dispatch = renderForm();

  fireEvent.click(screen.getByText('Continue'));

  expect(screen.getByText('Enter an address or add a point on the map.')).toBeInTheDocument();
  expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'CHANGE-PAGE' }));
});

test('stores map view mode in the shared form state', async () => {
  const dispatch = renderForm();

  fireEvent.click(screen.getByText('Map view'));
  await waitFor(() => expect(screen.queryByLabelText('area-or-town')).not.toBeInTheDocument());

  expect(dispatch).toHaveBeenCalledWith({
    type: 'SET-MAP-VIEW',
    payload: { name: 'address', mapView: true },
  });
});

test('restores map view mode when the question is rendered again', () => {
  renderForm({ address: true });

  expect(screen.getByText('List view')).toBeInTheDocument();
  expect(screen.getByLabelText('mapPoint')).toBeInTheDocument();
});

test('continues when a map point is provided', async () => {
  const dispatch = renderForm();

  fireEvent.click(screen.getByText('Map view'));
  await waitFor(() => expect(screen.queryByLabelText('area-or-town')).not.toBeInTheDocument());
  fireEvent.change(screen.getByLabelText('mapPoint'), { target: { value: 'provided location' } });
  fireEvent.click(screen.getByText('Continue'));

  await waitFor(() =>
    expect(dispatch).toHaveBeenCalledWith({
      type: 'CHANGE-PAGE',
      payload: { page: 'ANSWERS', stepNum: 0 },
    })
  );
});

test('continues when the required manual address fields are provided', () => {
  const dispatch = renderForm();

  fireEvent.change(screen.getByLabelText('area-or-town'), { target: { value: 'Birmingham' } });
  fireEvent.change(screen.getByLabelText('street'), { target: { value: 'Broad Street' } });
  fireEvent.click(screen.getByText('Continue'));

  expect(dispatch).toHaveBeenCalledWith({
    type: 'CHANGE-PAGE',
    payload: { page: 'ANSWERS', stepNum: 0 },
  });
});
