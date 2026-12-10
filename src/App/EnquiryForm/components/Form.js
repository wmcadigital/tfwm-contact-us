import React, { useContext, useState, useEffect, useLayoutEffect } from 'react';

import PropTypes from 'prop-types';

import { useForm } from 'react-hook-form';

import FileUpload from 'components/shared/FileUpload/FileUpload';
import YesOrNo from 'components/shared/YesOrNo/YesOrNo';
import RadioOptions from 'components/shared/RadioOptions/RadioOptions';
import FindAddress from 'components/shared/FindAddress/FindAddress';
import Dropdown from '../../../components/shared/Dropdown/Dropdown';
import Textarea from '../../../components/shared/Textarea/Textarea';
import Checkbox from '../../../components/shared/Checkbox/Checkbox';
import Input from '../../../components/shared/Input/Input';
import Number from '../../../components/shared/Number/Number';
import Date from '../../../components/shared/Date/Date';
import Address from '../../../components/shared/Address/Address';

import { FormDataContext } from '../../../globalState/ContactUsContext';

import Data from '../../ContactUs/newData.json';

const hasValue = (value) => (typeof value === 'string' ? value.trim() !== '' : value != null);

const isAddressMissing = (component, values) => {
  const requiredInputNames = (component.inputs || [])
    .filter((input) => input.required)
    .map((input) => input.name);
  const addressInputNames =
    requiredInputNames.length > 0
      ? requiredInputNames
      : (component.inputs || []).map((input) => input.name);
  const hasEnteredAddress =
    addressInputNames.length > 0 && addressInputNames.every((name) => hasValue(values[name]));

  const hasAddress =
    component.type === 'Address' && (hasValue(values.address) || hasValue(values[component.name]));
  const hasMapPoint = component.type === 'Address' && hasValue(values.mapPoint);
  const hasSelectedAddress = component.type === 'FindAddress' && hasValue(values['find-address']);

  return !(hasAddress || hasMapPoint || hasSelectedAddress || hasEnteredAddress);
};

const Form = () => {
  const [
    {
      stepNum,
      formData,
      formId,
      pageType,
      page,
      formComponents,
      mapViewModes = {},
      mapLocations = {},
    },
    formDispatch,
  ] = useContext(FormDataContext);
  const params = window.location.hash.slice(2);
  const formToLoad = formId || params;
  const findComponents = Data.pages.find(
    (pageData) => pageData.currentStepId === formToLoad
  ).formComponents;

  const [components, setComponents] = useState(findComponents);

  const [data, setData] = useState(components[stepNum]);

  useEffect(() => {
    setData(components[stepNum]);
  }, [stepNum, components]);

  useEffect(() => {
    formDispatch({
      type: 'SET-COMPONENTS',
      payload: {
        formComponents: components,
      },
    });
  }, [components, formDispatch]);

  useLayoutEffect(() => {
    if (formComponents.length > 1) {
      setComponents(formComponents);
    }
  }, [formComponents, page]);

  const prevStep = () => {
    formDispatch({
      type: 'PREV',
    });
  };

  const { register, handleSubmit, getValues, unregister } = useForm({
    shouldUnregister: true,
  });

  const EMAIL_REGEX =
    /^[a-z0-9_%+-]+(?:\.[a-z0-9_%+-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;

  const [formError, setFormError] = useState([]);

  const getRequiredFieldNames = () => {
    const names = [];
    (data.components || []).forEach((comp) => {
      if (comp.type === 'FindAddress' && comp.required) {
        names.push(comp.name);
      }
      if (comp.type === 'YesOrNo' && comp.required) {
        const hasInputs = comp.options && comp.options.some((o) => o.inputLabel1 || o.inputs);
        names.push(`yes-or-no${hasInputs ? '' : '-skip'}`);
      }
      if (comp.type === 'Date' && comp.required) {
        names.push('day', 'month', 'year');
        if (comp.showTime) names.push('hour', 'minute');
      }
      if (
        (comp.type === 'Input' ||
          comp.type === 'Number' ||
          comp.type === 'Textarea' ||
          comp.type === 'FileUpload' ||
          comp.type === 'Dropdown') &&
        comp.required
      ) {
        names.push(comp.name);
      }
      if (comp.inputs) {
        comp.inputs.forEach((input) => {
          if (input.required) names.push(input.name);
        });
      }
      if (comp.options) {
        comp.options.forEach((opt) => {
          if (opt.required) names.push(opt.name);
        });
      }
    });
    return names;
  };

  const continueHandler = () => {
    const values = getValues();
    const requiredFields = getRequiredFieldNames();

    const entries = Object.entries(values);

    const isEmpty = Object.keys(values).length === 0;
    const satisfiedAddressInputNames = (data.components || []).reduce((names, component) => {
      if (
        component.type === 'Address' &&
        component.required &&
        (hasValue(values.address) || hasValue(values.mapPoint))
      ) {
        (component.inputs || [])
          .filter((input) => input.required)
          .forEach((input) => names.add(input.name));
      }
      return names;
    }, new Set());
    const fieldErrors = entries
      .filter((val) => {
        if (requiredFields.includes(val[0]) && !val[1] && !satisfiedAddressInputNames.has(val[0]))
          return true;
        if (/email/i.test(val[0]) && val[1] !== '' && !EMAIL_REGEX.test(val[1])) return true;
        if (
          val[0] === 'pass-number' &&
          val[1] !== '' &&
          !/^6335970(107|114)\d{8}$/.test(val[1].replace(/\s/g, ''))
        )
          return true;
        return false;
      })
      .map((val) => val[0]);
    const addressErrors = (data.components || [])
      .filter(
        (component) =>
          ['Address', 'FindAddress'].includes(component.type) &&
          component.required &&
          isAddressMissing(component, values)
      )
      .map((component) => component.name);
    const errors = [...new Set([...fieldErrors, ...addressErrors])];

    setFormError(errors);

    if (data.hasDynamicComponents) {
      if (Object.keys(values).length > 1) {
        setComponents(data.dynamicComponents[0]);
      } else {
        setComponents(data.dynamicComponents[+Object.keys(values)[0]]);
      }
      return;
    }

    if (!isEmpty) {
      formDispatch({
        type: 'ADD-DATA',
        payload: {
          name: data.name,
          value: entries,
          stepNum,
          answerTitle: data.answerTitle,
          section: data.sectionDescription,
        },
      });
    }

    if (errors.length === 0) {
      if (stepNum === components.length - 1 || pageType === 'change') {
        formDispatch({
          type: 'CHANGE-PAGE',
          payload: { page: 'ANSWERS', stepNum },
        });
        return;
      }
      if (entries.length === 1 && entries[0][0] === 'yes-or-no-skip' && entries[0][1] === 'No') {
        if (stepNum === components.length - 2 || pageType === 'change') {
          formDispatch({
            type: 'CHANGE-PAGE',
            payload: { page: 'ANSWERS', stepNum },
          });
          return;
        }
        formDispatch({
          type: 'SKIP',
        });
      } else {
        formDispatch({
          type: 'NEXT',
        });
      }
    }
  };

  const getDefaultValue = (name) => {
    if (formData[data.name] && Array.isArray(formData[data.name].value)) {
      const entry = formData[data.name].value.find((value) => value[0] === name);
      return entry ? entry[1] : '';
    }
    return '';
  };
  useEffect(() => {
    const buttonFocusEl = document.getElementById('btn-focus');
    buttonFocusEl.focus();
    buttonFocusEl.blur();
  }, [data]);
  return (
    <div className="wmnds-container wmnds-container--main" style={{ padding: 0 }}>
      <div className="wmnds-col-1 wmnds-m-b-lg">
        {stepNum !== 0 && (
          <button type="button" className="wmnds-btn wmnds-btn--link" onClick={prevStep}>
            &lt; Back
          </button>
        )}
      </div>
      <button type="button" style={{ opacity: '0', all: 'unset' }} id="btn-focus" tabIndex="-1" />
      {data && (
        <div
          className="wmnds-bg-white wmnds-p-lg wmnds-p-l-md wmnds-col-1 wmnds-col-md-3-4"
          style={{ maxWidth: 608 }}
        >
          {data.sectionNum && (
            <p className="wmnds-m-b-xs">
              Section {data.sectionNum} of {data.sectionTotal || 2}
            </p>
          )}
          {data.sectionDescription && (
            <h4 className="wmnds-m-t-xs wmnds-m-b-lg">{data.sectionDescription}</h4>
          )}

          <h2 style={{ margin: 0, marginBottom: 30 }}>{data.title}</h2>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
            }}
          >
            {data.components.map((component) => (
              <div key={component.id}>
                {component.type === 'Dropdown' && (
                  <Dropdown
                    label={component.label}
                    details={component.details}
                    errorMsg={component.errorMsg}
                    required={component.required}
                    options={component.options}
                    name={component.name}
                    defaultValue={getDefaultValue(component.name)}
                    register={register}
                    errors={formError}
                  />
                )}

                {component.type === 'Textarea' && (
                  <Textarea
                    title={component.title}
                    text1={component.text1}
                    required={component.required}
                    text2={component.text2}
                    name={component.name}
                    errorMsg={component.errorMsg}
                    defaultValue={getDefaultValue(component.name)}
                    register={register}
                    errors={formError}
                  />
                )}

                {component.type === 'Input' && (
                  <Input
                    label={component.label}
                    label2={component.label2}
                    name={component.name}
                    defaultValue={getDefaultValue(component.name)}
                    errorMsg={component.errorMsg}
                    required={component.required}
                    register={register}
                    errors={formError}
                    unregister={unregister}
                    type={component.inputType}
                  />
                )}
                {component.type === 'Number' && (
                  <Number
                    label={component.label}
                    label2={component.label2}
                    name={component.name}
                    defaultValue={getDefaultValue(component.name)}
                    errorMsg={component.errorMsg}
                    required={component.required}
                    register={register}
                    errors={formError}
                    unregister={unregister}
                    type={component.inputType}
                  />
                )}
                {component.type === 'FindAddress' && (
                  <FindAddress
                    label={component.label}
                    name={component.name}
                    defaultValue={getDefaultValue(component.name)}
                    errorMsg={component.errorMsg}
                    required={component.required}
                    allowMapView={component.allowMapView}
                    mapViewMode={mapViewModes[component.name]}
                    mapLocation={mapLocations[component.name]}
                    onMapLocationChange={(location) =>
                      formDispatch({
                        type: 'SET-MAP-LOCATION',
                        payload: { name: component.name, location },
                      })
                    }
                    onMapViewModeChange={(mapView) =>
                      formDispatch({
                        type: 'SET-MAP-VIEW',
                        payload: { name: component.name, mapView },
                      })
                    }
                    register={register}
                    errors={formError}
                    inputs={component.inputs}
                    unregister={unregister}
                  />
                )}
                {component.type === 'FileUpload' && (
                  <FileUpload
                    label={component.label}
                    details={component.details}
                    name={component.name}
                    defaultValue={getDefaultValue(component.name)}
                    errorMsg={component.errorMsg}
                    required={component.required}
                    register={register}
                    errors={formError}
                    unregister={unregister}
                  />
                )}
                {component.type === 'Checkbox' && (
                  <Checkbox
                    label={component.label}
                    options={component.options}
                    name={component.name}
                    defaultValues={getDefaultValue(component.name)}
                    required={component.required}
                    register={register}
                    unregister={unregister}
                    errors={formError}
                  />
                )}
                {component.type === 'YesOrNo' && (
                  <YesOrNo
                    label={component.label}
                    options={component.options}
                    name={data.name}
                    defaultValue={formData[data.name] ? formData[data.name].value : ''}
                    required={component.required}
                    register={register}
                    errors={formError}
                    unregister={unregister}
                  />
                )}
                {component.type === 'Radios' && (
                  <RadioOptions
                    label={component.label}
                    options={component.options}
                    name={component.name}
                    defaultValues={[formData.email, formData.phone]}
                    required={component.required}
                    register={register}
                    errors={formError}
                    unregister={unregister}
                  />
                )}
                {component.type === 'Date' && (
                  <Date
                    name={component.name}
                    dayDefaultValue={
                      formData[data.name]
                        ? formData[data.name].value.find((v) => v[0] === 'day')?.[1]
                        : undefined
                    }
                    monthDefaultValue={
                      formData[data.name]
                        ? formData[data.name].value.find((v) => v[0] === 'month')?.[1]
                        : undefined
                    }
                    yearDefaultValue={
                      formData[data.name]
                        ? formData[data.name].value.find((v) => v[0] === 'year')?.[1]
                        : undefined
                    }
                    hourDefaultValue={
                      formData[data.name]
                        ? formData[data.name].value.find((v) => v[0] === 'hour')?.[1]
                        : undefined
                    }
                    minuteDefaultValue={
                      formData[data.name]
                        ? formData[data.name].value.find((v) => v[0] === 'minute')?.[1]
                        : undefined
                    }
                    required={component.required}
                    register={register}
                    errors={formError}
                    label={component.label}
                    showTime={component.showTime}
                  />
                )}
                {component.type === 'Address' && (
                  <Address
                    label={component.label}
                    name={component.name}
                    defaultValue={formData[component.name]}
                    errorMsg={component.errorMsg}
                    required={component.required}
                    allowMapView={component.allowMapView}
                    mapViewMode={mapViewModes[component.name]}
                    mapLocation={mapLocations[component.name]}
                    onMapLocationChange={(location) =>
                      formDispatch({
                        type: 'SET-MAP-LOCATION',
                        payload: { name: component.name, location },
                      })
                    }
                    onMapViewModeChange={(mapView) =>
                      formDispatch({
                        type: 'SET-MAP-VIEW',
                        payload: { name: component.name, mapView },
                      })
                    }
                    register={register}
                    errors={formError}
                    inputs={component.inputs}
                    unregister={unregister}
                  />
                )}
              </div>
            ))}

            <button
              onClick={continueHandler}
              className="wmnds-btn"
              style={{ margin: 0, marginTop: 10 }}
              type="button"
            >
              Continue
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export default Form;
